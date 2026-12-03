import { useEffect, useRef, useState } from 'react';
import { useStore } from '@/storage/store';

const IDLE_AFTER = 90_000;
const TICK = 15_000;

/**
 * Conta tempo de estudo ATIVO: a aba precisa estar visível e ter havido
 * interação (teclado, ponteiro ou rolagem) nos últimos 90 segundos.
 */
export function useStudyTimer(lessonId: string | null): void {
  const addStudyTime = useStore((s) => s.addStudyTime);
  useEffect(() => {
    let lastActivity = Date.now();
    let lastTick = Date.now();
    const touch = () => {
      lastActivity = Date.now();
    };
    const events = ['keydown', 'pointerdown', 'pointermove', 'wheel', 'scroll'] as const;
    events.forEach((e) => window.addEventListener(e, touch, { passive: true }));

    const tick = () => {
      const now = Date.now();
      const elapsed = now - lastTick;
      lastTick = now;
      // Intervalos muito longos indicam que a aba dormiu: não contam.
      if (document.visibilityState === 'visible' && now - lastActivity < IDLE_AFTER && elapsed < TICK * 3) addStudyTime(lessonId, elapsed);
    };
    const id = window.setInterval(tick, TICK);
    const onVisibility = () => {
      if (document.visibilityState === 'hidden') tick();
      else lastTick = Date.now();
    };
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      tick();
      window.clearInterval(id);
      events.forEach((e) => window.removeEventListener(e, touch));
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, [lessonId, addStudyTime]);
}

const DWELL = 1200;

/**
 * Marca uma seção como percorrida quando o INÍCIO dela já passou pela tela e o
 * FIM permanece visível por um instante. Saltar por âncora para a seção
 * seguinte, ou rolar a página de uma vez até o fim, não conta.
 */
export function useSectionSeen(onReached: () => void, enabled: boolean) {
  const startRef = useRef<HTMLDivElement>(null);
  const endRef = useRef<HTMLDivElement>(null);
  const callback = useRef(onReached);
  callback.current = onReached;

  useEffect(() => {
    const start = startRef.current;
    const end = endRef.current;
    if (!start || !end || !enabled) return;
    let timer: number | undefined;
    let startSeen = false;
    // A faixa superior é coberta pelo cabeçalho fixo: não conta como visível.
    const options = { threshold: 1, rootMargin: '-60px 0px 0px 0px' };
    const startObserver = new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting) startSeen = true;
    }, options);
    const endObserver = new IntersectionObserver(([entry]) => {
      window.clearTimeout(timer);
      if (entry.isIntersecting) {
        timer = window.setTimeout(() => {
          if (startSeen) callback.current();
        }, DWELL);
      }
    }, options);
    startObserver.observe(start);
    endObserver.observe(end);
    return () => {
      window.clearTimeout(timer);
      startObserver.disconnect();
      endObserver.disconnect();
    };
  }, [enabled]);

  return { startRef, endRef };
}

/** Id do elemento (entre os informados) que está mais próximo do topo da janela. */
export function useActiveAnchor(ids: string[]): string | null {
  const [active, setActive] = useState<string | null>(null);
  const key = ids.join('|');
  useEffect(() => {
    const update = () => {
      let current: string | null = null;
      for (const id of ids) {
        const el = document.getElementById(id);
        if (el && el.getBoundingClientRect().top <= 140) current = id;
      }
      setActive(current ?? ids[0] ?? null);
    };
    update();
    window.addEventListener('scroll', update, { passive: true });
    return () => window.removeEventListener('scroll', update);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);
  return active;
}
