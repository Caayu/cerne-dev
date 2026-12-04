/**
 * A moldura de medição, em C++20 portável (Clang, GCC e MSVC; macOS, Linux e Windows).
 *
 * É a mesma para todo experimento e para toda variante. Vai para o compilador junto com as fontes do experimento, e
 * `variant.cpp` — a única unidade que muda entre variantes — é compilada SEPARADA: sem link-time optimization, o
 * compilador que gera o laço de medição não vê o corpo de `kernel`, e o que gera `kernel` não vê quem consome o resultado.
 *
 * Os parâmetros chegam pela entrada padrão, porque o programa não recebe argumentos (o supervisor do Sandbox não os
 * passa). Nada é escrito durante as medições.
 */
import { BENCH_LIMITS } from './contract.ts';
import type { SourceFile } from '../runtime/contract.ts';

const HEADER = String.raw`// Cerne — moldura de medição. Igual para todas as variantes.
#pragma once

#include <algorithm>
#include <atomic>
#include <chrono>
#include <cstddef>
#include <cstdint>
#include <memory>
#include <thread>
#include <utility>
#include <vector>

namespace cerne {

using Clock = std::chrono::steady_clock;

struct Params {
    std::size_t n = 0;
    std::uint64_t seed = 0;
    unsigned threads = 1;
    std::int64_t arg = 0;
};

// SplitMix64: pequeno, determinístico e igual em todo compilador (as distribuições de <random> não são).
class Random {
public:
    explicit Random(std::uint64_t seed) : state_(seed) {}
    std::uint64_t next() {
        std::uint64_t z = (state_ += 0x9E3779B97F4A7C15ull);
        z = (z ^ (z >> 30)) * 0xBF58476D1CE4E5B9ull;
        z = (z ^ (z >> 27)) * 0x94D049BB133111EBull;
        return z ^ (z >> 31);
    }
    std::uint64_t below(std::uint64_t limit) { return next() % limit; }
    // Múltiplo de 1/1024 em [low, high): somas e produtos pequenos ficam exatos em float.
    float quantized(float low, float high) {
        const auto steps = static_cast<std::uint64_t>((high - low) * 1024.0f);
        return low + static_cast<float>(below(steps == 0 ? 1 : steps)) / 1024.0f;
    }
    float uniform(float low, float high) { return low + (high - low) * static_cast<float>(next() >> 40) / 16777216.0f; }

private:
    std::uint64_t state_;
};

template <class T>
void shuffle(std::vector<T>& items, Random& random) {
    for (std::size_t i = items.size(); i > 1; --i) std::swap(items[i - 1], items[static_cast<std::size_t>(random.below(i))]);
}

// Valores que a variante e a referência precisam produzir iguais.
class Check {
public:
    void add(double value) { if (values_.size() < ${BENCH_LIMITS.checks}) values_.push_back(value); }
    void add(std::uint64_t value) {
        add(static_cast<double>(value >> 32));
        add(static_cast<double>(value & 0xFFFFFFFFull));
    }
    const std::vector<double>& values() const { return values_; }

private:
    std::vector<double> values_;
};

void escape(const volatile void* address);

// O valor precisa existir na memória e pode ter sido lido: o compilador não descarta o cálculo que o produziu.
// Não impede outras otimizações: se as entradas forem constantes, o cálculo ainda pode ser feito na compilação.
template <class T>
inline void keep(const T& value) {
#if defined(__GNUC__) || defined(__clang__)
    asm volatile("" : : "g"(&value) : "memory");
#else
    escape(&value);
#endif
}

// Toda a memória pode ter mudado ou sido lida: escritas pendentes não são descartadas.
inline void clobber() {
#if defined(__GNUC__) || defined(__clang__)
    asm volatile("" : : : "memory");
#else
    escape(nullptr);
#endif
}

struct Trace {
    Clock::time_point begin, end;
    std::vector<Clock::time_point> started, finished;
};

// Grupo de threads que já existe antes da medição: um fork-join por chamada, sem criar threads.
// Quem chama é o executor 0. Não há roubo de trabalho: a divisão é de quem usa.
class Team {
public:
    explicit Team(unsigned workers) : workers_(std::max(1u, workers)) {
        trace_.started.resize(workers_);
        trace_.finished.resize(workers_);
        for (unsigned id = 1; id < workers_; ++id) threads_.emplace_back([this, id] { loop(id); });
    }
    ~Team() {
        stopping_.store(true, std::memory_order_relaxed);
        epoch_.fetch_add(1, std::memory_order_release);
        epoch_.notify_all();
        for (std::thread& t : threads_) t.join();
    }
    Team(const Team&) = delete;
    Team& operator=(const Team&) = delete;

    unsigned size() const { return workers_; }

    // Executa f(id) em todos os executores e só volta quando todos terminaram.
    template <class F>
    void run(F&& f) {
        using Function = std::remove_reference_t<F>;
        context_ = const_cast<void*>(static_cast<const void*>(std::addressof(f)));
        call_ = [](void* context, unsigned id) { (*static_cast<Function*>(context))(id); };
        if (tracing_) trace_.begin = Clock::now();
        pending_.store(workers_ - 1, std::memory_order_relaxed);
        epoch_.fetch_add(1, std::memory_order_release);
        epoch_.notify_all();
        work(0);
        for (unsigned left = pending_.load(std::memory_order_acquire); left != 0; left = pending_.load(std::memory_order_acquire)) pending_.wait(left, std::memory_order_acquire);
        if (tracing_) trace_.end = Clock::now();
    }

    // Parte contígua de [0, n) do executor id.
    std::pair<std::size_t, std::size_t> slice(std::size_t n, unsigned id) const { return {n * id / workers_, n * (id + std::size_t{1}) / workers_}; }

    void tracing(bool on) { tracing_ = on; }
    const Trace& trace() const { return trace_; }

private:
    void work(unsigned id) {
        if (tracing_) trace_.started[id] = Clock::now();
        call_(context_, id);
        if (tracing_) trace_.finished[id] = Clock::now();
    }
    void loop(unsigned id);

    unsigned workers_;
    std::atomic<unsigned> epoch_{0};
    std::atomic<unsigned> pending_{0};
    std::atomic<bool> stopping_{false};
    void* context_ = nullptr;
    void (*call_)(void*, unsigned) = nullptr;
    bool tracing_ = false;
    Trace trace_;
    std::vector<std::thread> threads_;
};

}  // namespace cerne
`;

const MAIN = String.raw`// Cerne — laço de medição. Igual para todas as variantes; o que muda é a função kernel de variant.cpp.
#if defined(_MSC_VER)
#define _CRT_SECURE_NO_WARNINGS
#endif
#include "bench.hpp"
#include "world.hpp"

#include <cinttypes>
#include <cmath>
#include <cstdio>
#include <cstdlib>
#include <limits>
#include <string>

#if defined(_WIN32)
#define WIN32_LEAN_AND_MEAN
#define NOMINMAX
#include <windows.h>
#define PSAPI_VERSION 2
#include <psapi.h>
#elif defined(__APPLE__)
#include <libproc.h>
#include <pthread.h>
#include <sys/resource.h>
#include <unistd.h>
#else
#include <sys/resource.h>
#include <unistd.h>
#endif

#if defined(__x86_64__) || defined(_M_X64)
#if defined(_MSC_VER) && !defined(__clang__)
#include <immintrin.h>
#include <intrin.h>
#else
#include <cpuid.h>
#endif
#endif
#if defined(_MSC_VER) && !defined(__clang__)
#include <intrin.h>
#endif

void kernel(World& world);

namespace cerne {

const volatile void* volatile escaped = nullptr;
void escape(const volatile void* address) {
    escaped = address;
#if defined(_MSC_VER) && !defined(__clang__)
    _ReadWriteBarrier();
#endif
}

namespace {

using Ns = std::int64_t;
Ns between(Clock::time_point a, Clock::time_point b) { return std::chrono::duration_cast<std::chrono::nanoseconds>(b - a).count(); }

// Todas as threads do benchmark pedem a mesma classe de escalonamento. É um pedido: o sistema decide onde executar.
void prefer_performance() {
#if defined(__APPLE__)
    pthread_set_qos_class_self_np(QOS_CLASS_USER_INTERACTIVE, 0);
#endif
}

// -1: o sistema não informa esta grandeza com resolução útil.
struct Counters {
    std::int64_t cpu_ns = -1, instructions = -1, cycles = -1, p_cycles = -1, switches = -1, faults = -1;
};

Counters counters() {
    Counters c;
#if defined(_WIN32)
    PROCESS_MEMORY_COUNTERS memory{};
    if (GetProcessMemoryInfo(GetCurrentProcess(), &memory, sizeof memory)) c.faults = static_cast<std::int64_t>(memory.PageFaultCount);
#else
    rusage usage{};
    if (getrusage(RUSAGE_SELF, &usage) == 0) {
        c.cpu_ns = (static_cast<std::int64_t>(usage.ru_utime.tv_sec) + usage.ru_stime.tv_sec) * 1'000'000'000 + (static_cast<std::int64_t>(usage.ru_utime.tv_usec) + usage.ru_stime.tv_usec) * 1'000;
        c.switches = usage.ru_nivcsw;
        c.faults = usage.ru_minflt + usage.ru_majflt;
    }
#if defined(__APPLE__) && defined(RUSAGE_INFO_V6)
    rusage_info_v6 info{};
    if (proc_pid_rusage(getpid(), RUSAGE_INFO_V6, reinterpret_cast<rusage_info_t*>(&info)) == 0 && info.ri_instructions > 0 && info.ri_cycles > 0) {
        c.instructions = static_cast<std::int64_t>(info.ri_instructions);
        c.cycles = static_cast<std::int64_t>(info.ri_cycles);
        c.p_cycles = static_cast<std::int64_t>(info.ri_pcycles);
    }
#endif
#endif
    return c;
}

std::int64_t peak_rss() {
#if defined(_WIN32)
    PROCESS_MEMORY_COUNTERS memory{};
    return GetProcessMemoryInfo(GetCurrentProcess(), &memory, sizeof memory) ? static_cast<std::int64_t>(memory.PeakWorkingSetSize) : -1;
#else
    rusage usage{};
    if (getrusage(RUSAGE_SELF, &usage) != 0) return -1;
#if defined(__APPLE__)
    return static_cast<std::int64_t>(usage.ru_maxrss);
#else
    return static_cast<std::int64_t>(usage.ru_maxrss) * 1024;
#endif
#endif
}

// Memória em uso agora: o limite pega a alocação antes que ela vire pico do sistema.
std::int64_t in_use() {
#if defined(_WIN32)
    PROCESS_MEMORY_COUNTERS memory{};
    return GetProcessMemoryInfo(GetCurrentProcess(), &memory, sizeof memory) ? static_cast<std::int64_t>(memory.PagefileUsage) : -1;
#elif defined(__APPLE__) && defined(RUSAGE_INFO_V6)
    rusage_info_v6 info{};
    return proc_pid_rusage(getpid(), RUSAGE_INFO_V6, reinterpret_cast<rusage_info_t*>(&info)) == 0 ? static_cast<std::int64_t>(info.ri_phys_footprint) : -1;
#else
    return peak_rss();
#endif
}

const char* counter_source() {
#if defined(__APPLE__) && defined(RUSAGE_INFO_V6)
    return counters().instructions >= 0 ? "proc_pid_rusage" : "none";
#else
    return "none";
#endif
}

std::string simd_features() {
    std::string found;
    [[maybe_unused]] auto add = [&](const char* name) { found += found.empty() ? "" : ","; found += name; };
#if defined(__aarch64__) || defined(_M_ARM64)
    add("neon");
#elif defined(__x86_64__) || defined(_M_X64)
    unsigned a = 0, b = 0, c = 0, d = 0;
    auto cpuid = [&](unsigned leaf) {
#if defined(_MSC_VER) && !defined(__clang__)
        int r[4];
        __cpuidex(r, static_cast<int>(leaf), 0);
        a = static_cast<unsigned>(r[0]); b = static_cast<unsigned>(r[1]); c = static_cast<unsigned>(r[2]); d = static_cast<unsigned>(r[3]);
#else
        __cpuid_count(leaf, 0, a, b, c, d);
#endif
    };
    cpuid(0);
    const unsigned leaves = a;
    cpuid(1);
    add("sse2");
    if (c & (1u << 19)) add("sse4.1");
    // O processador ter AVX não basta: o sistema operacional precisa salvar os registradores (XCR0).
    unsigned long long xcr0 = 0;
    if (c & (1u << 27)) {
#if defined(_MSC_VER) && !defined(__clang__)
        xcr0 = _xgetbv(0);
#else
        unsigned low = 0, high = 0;
        asm volatile("xgetbv" : "=a"(low), "=d"(high) : "c"(0));
        xcr0 = (static_cast<unsigned long long>(high) << 32) | low;
#endif
    }
    const bool avx = (c & (1u << 28)) && (xcr0 & 0x6) == 0x6;
    if (avx) add("avx");
    if (avx && leaves >= 7) {
        cpuid(7);
        if (b & (1u << 5)) add("avx2");
        if ((b & (1u << 16)) && (xcr0 & 0xE6) == 0xE6) add("avx512f");
    }
#endif
    return found.empty() ? "none" : found;
}

// Menor passo visível do relógio e custo de um par de leituras.
std::pair<Ns, Ns> measure_clock() {
    Ns tick = std::numeric_limits<Ns>::max();
    for (int i = 0; i < 200; ++i) {
        const auto a = Clock::now();
        auto b = a;
        while (b == a) b = Clock::now();
        tick = std::min(tick, between(a, b));
    }
    const auto begin = Clock::now();
    for (int i = 0; i < 2000; ++i) keep(Clock::now());
    return {tick, between(begin, Clock::now()) / 2000};
}

[[noreturn]] void stop(const char* line, int code) {
    std::printf("@@cerne %s\n", line);
    std::fflush(stdout);
    std::_Exit(code);
}

// Encerra o processo por conta própria se ele passar do prazo ou da memória, mesmo que ninguém o esteja esperando.
// Zero desliga o limite: no debugger, o tempo parado em um breakpoint não é do programa.
void watch(std::int64_t deadline_ms, std::int64_t memory_bytes) {
    std::thread([=] {
        const auto begin = Clock::now();
        for (;;) {
            std::this_thread::sleep_for(std::chrono::milliseconds(20));
            if (memory_bytes > 0 && in_use() > memory_bytes) stop("limit memory", 97);
            if (deadline_ms > 0 && between(begin, Clock::now()) > deadline_ms * 1'000'000) stop("limit time", 98);
        }
    }).detach();
}

constexpr int verify_calls = 2;

// Templates: o experimento pode não ter reset() nem team.
template <class W>
void reset(W& world) {
    if constexpr (requires { world.reset(); }) world.reset();
}

// Anatomia de um lote paralelo: instrumentada e fora das amostras, porque ler o relógio em cada thread custa tempo.
template <class W>
Ns anatomy(W& world, unsigned threads, Trace& trace) {
    if constexpr (requires { world.team; }) {
        if (threads > 1) {
            const auto begin = Clock::now();
            { Team fresh(threads); }
            const Ns create_ns = between(begin, Clock::now());
            world.team.tracing(true);
            reset(world);
            kernel(world);
            world.team.tracing(false);
            trace = world.team.trace();
            // A variante pode não ter usado o grupo.
            return trace.begin == Clock::time_point{} ? -1 : create_ns;
        }
    }
    return -1;
}

struct Mismatch {
    std::size_t index;
    double expected, actual;
};

// Um mundo novo, duas chamadas, e a comparação com a referência do experimento, calculada de outro modo.
std::vector<Mismatch> verify(const Params& params, double tolerance, std::size_t& compared) {
    auto world = std::make_unique<World>(params);
    reset(*world);
    for (int i = 0; i < verify_calls; ++i) kernel(*world);
    Check actual, expected;
    world->check(actual);
    World::expect(params, verify_calls, expected);
    compared = expected.values().size();
    std::vector<Mismatch> wrong;
    if (actual.values().size() != compared || compared == 0) {
        wrong.push_back({compared, static_cast<double>(compared), static_cast<double>(actual.values().size())});
        return wrong;
    }
    for (std::size_t i = 0; i < compared && wrong.size() < 8; ++i) {
        const double e = expected.values()[i], a = actual.values()[i];
        const bool same = e == a || std::abs(e - a) <= tolerance * std::max(1.0, std::abs(e));
        if (!same) wrong.push_back({i, e, a});
    }
    return wrong;
}

struct Batch {
    Ns ns = 0;
    Counters before, after;
};

Batch batch(World& world, std::int64_t iterations) {
    Batch b;
    reset(world);
    clobber();
    b.before = counters();
    const auto begin = Clock::now();
    for (std::int64_t i = 0; i < iterations; ++i) {
        kernel(world);
        clobber();
    }
    const auto end = Clock::now();
    b.after = counters();
    keep(world);
    b.ns = between(begin, end);
    return b;
}

std::int64_t difference(std::int64_t a, std::int64_t b) { return a < 0 || b < 0 ? -1 : b - a; }

void print_mismatch(const std::vector<Mismatch>& wrong) {
    for (const Mismatch& m : wrong) std::printf("@@cerne wrong %zu %.17g %.17g\n", m.index, m.expected, m.actual);
}

}  // namespace

void Team::loop(unsigned id) {
    prefer_performance();
    unsigned seen = 0;
    for (;;) {
        epoch_.wait(seen, std::memory_order_acquire);
        const unsigned now = epoch_.load(std::memory_order_acquire);
        if (now == seen) continue;
        seen = now;
        if (stopping_.load(std::memory_order_relaxed)) return;
        work(id);
        if (pending_.fetch_sub(1, std::memory_order_acq_rel) == 1) pending_.notify_one();
    }
}

}  // namespace cerne

int main() {
    using namespace cerne;
    const auto started = Clock::now();
    char mode[16] = {};
    std::uint64_t n = 0, seed = 0;
    unsigned threads = 1;
    std::int64_t arg = 0, samples = 0, iterations = 0, warmup_ns = 0, region_ns = 0, deadline_ms = 0, memory_bytes = 0;
    double tolerance = 0;
    if (std::scanf("%15s %" SCNu64 " %u %" SCNd64 " %" SCNu64 " %" SCNd64 " %" SCNd64 " %" SCNd64 " %" SCNd64 " %" SCNd64 " %" SCNd64 " %lf", mode, &n, &threads, &arg, &seed, &samples, &iterations, &warmup_ns,
                   &region_ns, &deadline_ms, &memory_bytes, &tolerance) != 12)
        stop("error parameters", 96);
    const std::string action = mode;
    prefer_performance();

    if (action == "probe") {
        const auto [tick, overhead] = measure_clock();
        std::printf("@@cerne begin 1\n@@cerne clock %" PRId64 " %" PRId64 "\n@@cerne cpus %u\n@@cerne simd %s\n@@cerne counters %s\n@@cerne end\n", tick, overhead, std::thread::hardware_concurrency(), simd_features().c_str(),
                    counter_source());
        return 0;
    }

    watch(deadline_ms, memory_bytes);
    const Params params{static_cast<std::size_t>(n), seed, threads, arg};

    const auto verify_begin = Clock::now();
    std::size_t compared = 0;
    const std::vector<Mismatch> early = verify(params, tolerance, compared);
    if (!early.empty()) {
        // Uma variante incorreta não chega a ser medida.
        print_mismatch(early);
        stop("incorrect", 95);
    }
    Ns verify_ns = between(verify_begin, Clock::now());

    const auto prepare_begin = Clock::now();
    auto world = std::make_unique<World>(params);
    reset(*world);
    const Ns prepare_ns = between(prepare_begin, Clock::now());

    // Aquecimento: chega à frequência de trabalho, preenche caches e mapeia páginas. Fora das amostras.
    const auto warm_begin = Clock::now();
    std::vector<Ns> warm;
    if (action == "pilot") {
        // Calibração: dobra o lote até a região mínima, já aquecido.
        std::int64_t count = 1;
        Ns took = 0;
        for (;;) {
            took = batch(*world, count).ns;
            if (took >= region_ns && between(warm_begin, Clock::now()) >= warmup_ns) break;
            if (took < region_ns && count < ${BENCH_LIMITS.iterations}) count = took > region_ns / 64 ? std::max(count + 1, static_cast<std::int64_t>(static_cast<double>(count) * static_cast<double>(region_ns) * 1.15 / static_cast<double>(std::max<Ns>(took, 1)))) : count * 2;
            count = std::min<std::int64_t>(count, ${BENCH_LIMITS.iterations});
            if (took < region_ns && count == ${BENCH_LIMITS.iterations}) break;
        }
        iterations = count;
        samples = 1;
    } else {
        while (between(warm_begin, Clock::now()) < warmup_ns) {
            const Ns took = batch(*world, iterations).ns;
            if (warm.size() < 64) warm.push_back(took);
        }
    }
    const Ns warm_ns = between(warm_begin, Clock::now());

    if (action == "profile") {
        // Só para amostragem da pilha de fora: nada é cronometrado. region_ns é a duração total.
        std::printf("@@cerne ready\n");
        std::fflush(stdout);
        const auto begin = Clock::now();
        while (between(begin, Clock::now()) < region_ns) batch(*world, iterations);
        std::printf("@@cerne end\n");
        return 0;
    }

    std::vector<Batch> taken;
    taken.reserve(static_cast<std::size_t>(samples));
    for (std::int64_t i = 0; i < samples; ++i) taken.push_back(batch(*world, iterations));

    Trace trace;
    const Ns create_ns = anatomy(*world, threads, trace);

    Ns measured_ns = 0;
    for (const Batch& b : taken) measured_ns += b.ns;
    const std::uint64_t items = world->items(), bytes = world->bytes();
    const std::int64_t rss = peak_rss();
    world.reset();

    const auto late_begin = Clock::now();
    const std::vector<Mismatch> late = verify(params, tolerance, compared);
    verify_ns += between(late_begin, Clock::now());
    if (!late.empty()) {
        print_mismatch(late);
        stop("incorrect", 95);
    }

    std::printf("@@cerne begin 1\n@@cerne shape %" PRIu64 " %" PRIu64 " %zu\n@@cerne iterations %" PRId64 "\n", items, bytes, compared, iterations);
    std::printf("@@cerne warmup");
    for (const Ns w : warm) std::printf(" %" PRId64, w);
    std::printf("\n");
    for (const Batch& b : taken)
        std::printf("@@cerne sample %" PRId64 " %" PRId64 " %" PRId64 " %" PRId64 " %" PRId64 " %" PRId64 " %" PRId64 "\n", b.ns, difference(b.before.cpu_ns, b.after.cpu_ns), difference(b.before.instructions, b.after.instructions),
                    difference(b.before.cycles, b.after.cycles), difference(b.before.p_cycles, b.after.p_cycles), difference(b.before.switches, b.after.switches), difference(b.before.faults, b.after.faults));
    if (create_ns >= 0 && !trace.started.empty()) {
        const auto first_end = *std::min_element(trace.finished.begin(), trace.finished.end());
        const auto last_end = *std::max_element(trace.finished.begin(), trace.finished.end());
        const auto last_start = *std::max_element(trace.started.begin(), trace.started.end());
        std::printf("@@cerne anatomy %" PRId64 " %" PRId64 " %" PRId64 " %" PRId64, create_ns, between(trace.begin, trace.end), between(trace.begin, last_start), between(first_end, last_end));
        for (std::size_t i = 0; i < trace.started.size(); ++i) std::printf(" %" PRId64, between(trace.started[i], trace.finished[i]));
        std::printf("\n");
    }
    std::printf("@@cerne time %" PRId64 " %" PRId64 " %" PRId64 " %" PRId64 " %" PRId64 "\n@@cerne rss %" PRId64 "\n@@cerne end\n", between(started, Clock::now()), prepare_ns, warm_ns, measured_ns, verify_ns, rss);
    return 0;
}
`;

const PROBE_WORLD = `#pragma once
#include "bench.hpp"
struct World {
    explicit World(const cerne::Params&) {}
    void check(cerne::Check& out) const { out.add(1.0); }
    static void expect(const cerne::Params&, int, cerne::Check& out) { out.add(1.0); }
    std::uint64_t items() const { return 1; }
    std::uint64_t bytes() const { return 0; }
};
`;

export const HARNESS_FILES: SourceFile[] = [
  { path: 'bench.hpp', content: HEADER },
  { path: 'bench_main.cpp', content: MAIN },
];
/** Programa mínimo que responde ao modo `probe`: relógio, SIMD e contadores, antes de compilar qualquer variante. */
export const PROBE_FILES: SourceFile[] = [...HARNESS_FILES, { path: 'world.hpp', content: PROBE_WORLD }, { path: 'variant.cpp', content: '#include "world.hpp"\nvoid kernel(World&) {}\n' }];
/** Nomes que um experimento não pode redefinir. */
export const RESERVED = HARNESS_FILES.map((f) => f.path);

export interface HarnessInput {
  mode: 'probe' | 'pilot' | 'measure' | 'profile';
  n: number;
  threads: number;
  arg: number;
  seed: number;
  samples: number;
  iterations: number;
  warmupMs: number;
  minRegionMs: number;
  deadlineMs: number;
  memoryBytes: number;
  tolerance: number;
}
export const harnessInput = (i: HarnessInput): string =>
  `${[i.mode, i.n, i.threads, i.arg, i.seed, i.samples, i.iterations, Math.round(i.warmupMs * 1e6), Math.round(i.minRegionMs * 1e6), i.deadlineMs, i.memoryBytes, i.tolerance].join(' ')}\n`;

export interface HarnessSample {
  ns: number;
  cpuNs: number | null;
  instructions: number | null;
  cycles: number | null;
  pCycles: number | null;
  switches: number | null;
  faults: number | null;
}
export interface HarnessOutput {
  items: number;
  bytes: number;
  checks: number;
  iterations: number;
  warmup: number[];
  samples: HarnessSample[];
  anatomy: { createNs: number; totalNs: number; lastStartNs: number; imbalanceNs: number; busyNs: number[] } | null;
  time: { main: number; prepare: number; warmup: number; measured: number; verify: number };
  peakRssBytes: number | null;
}
export type HarnessReply =
  | { kind: 'ok'; output: HarnessOutput }
  | { kind: 'incorrect'; mismatch: { index: number; expected: number; actual: number }[] }
  | { kind: 'limit'; what: 'memory' | 'time' }
  | { kind: 'protocol'; message: string };

const PREFIX = '@@cerne ';
/** Linhas da moldura, separadas do que o código do aluno tenha escrito. Uma linha de texto sem quebra antes da nossa não a esconde. */
function lines(stdout: string): string[][] {
  return stdout.split(/\r?\n/).flatMap((l) => {
    const at = l.indexOf(PREFIX);
    return at < 0 ? [] : [l.slice(at + PREFIX.length).trim().split(/\s+/)];
  });
}
const optional = (x: number): number | null => (x < 0 ? null : x);

export function parseHarness(stdout: string, expectedSamples: number): HarnessReply {
  const all = lines(stdout);
  const of = (name: string) => all.filter((l) => l[0] === name).map((l) => l.slice(1));
  const limit = of('limit')[0]?.[0];
  if (limit === 'memory' || limit === 'time') return { kind: 'limit', what: limit };
  if (of('incorrect').length) return { kind: 'incorrect', mismatch: of('wrong').slice(0, 8).map(([i, e, a]) => ({ index: Number(i), expected: Number(e), actual: Number(a) })) };
  const bad = (message: string): HarnessReply => ({ kind: 'protocol', message });
  const only = (name: string): number[] | null => {
    const found = of(name);
    return found.length === 1 ? found[0].map(Number) : null;
  };
  if (of('begin').length !== 1 || of('end').length !== 1) return bad('o programa não concluiu o protocolo de medição');
  const [shape, iterations, warmup, time, rss] = [only('shape'), only('iterations'), only('warmup'), only('time'), only('rss')];
  if (!shape || shape.length !== 3 || !iterations || iterations.length !== 1 || !warmup || !time || time.length !== 5 || !rss || rss.length !== 1) return bad('o programa escreveu um protocolo incompleto ou repetido');
  const samples = of('sample').map((l) => l.map(Number));
  if (samples.length !== expectedSamples || samples.some((s) => s.length !== 7 || s[0] < 0)) return bad(`eram esperadas ${expectedSamples} amostras e vieram ${samples.length}`);
  const anatomy = only('anatomy');
  const numbers = [...shape, ...iterations, ...warmup, ...time, ...rss, ...samples.flat(), ...(anatomy ?? [])];
  if (numbers.some((x) => !Number.isSafeInteger(x))) return bad('o programa escreveu um número inválido');
  return {
    kind: 'ok',
    output: {
      items: shape[0],
      bytes: shape[1],
      checks: shape[2],
      iterations: iterations[0],
      warmup,
      samples: samples.map(([ns, cpu, ins, cyc, p, sw, fl]) => ({ ns, cpuNs: optional(cpu), instructions: optional(ins), cycles: optional(cyc), pCycles: optional(p), switches: optional(sw), faults: optional(fl) })),
      anatomy: anatomy && anatomy.length >= 6 ? { createNs: anatomy[0], totalNs: anatomy[1], lastStartNs: anatomy[2], imbalanceNs: anatomy[3], busyNs: anatomy.slice(4) } : null,
      time: { main: time[0], prepare: time[1], warmup: time[2], measured: time[3], verify: time[4] },
      peakRssBytes: optional(rss[0]),
    },
  };
}

export interface ProbeOutput {
  tickNs: number;
  overheadNs: number;
  cpus: number;
  simd: string[];
  counters: string | null;
}
export function parseProbe(stdout: string): ProbeOutput | null {
  const all = lines(stdout);
  const get = (name: string) => all.find((l) => l[0] === name)?.slice(1);
  const [clock, cpus, simd, counters] = [get('clock'), get('cpus'), get('simd'), get('counters')];
  if (!get('end') || !clock || !cpus || !simd || !counters) return null;
  const [tickNs, overheadNs, n] = [Number(clock[0]), Number(clock[1]), Number(cpus[0])];
  if (![tickNs, overheadNs, n].every(Number.isFinite)) return null;
  return { tickNs, overheadNs, cpus: n, simd: simd[0] === 'none' ? [] : simd[0].split(','), counters: counters[0] === 'none' ? null : counters[0] };
}
