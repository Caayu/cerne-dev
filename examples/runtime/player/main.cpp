#include <iostream>
#include "player.h"

int main() {
    Player hero;
    hero.takeDamage(30.0f);
    std::cout << "HP: " << hero.health() << '\n';
}
