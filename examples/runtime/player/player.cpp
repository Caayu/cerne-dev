#include "player.h"

void Player::takeDamage(float amount) {
    m_health -= amount;
    if (m_health < 0.0f) m_health = 0.0f;
}
