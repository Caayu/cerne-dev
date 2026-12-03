#pragma once

class Player {
public:
    void takeDamage(float amount);
    float health() const { return m_health; }

private:
    float m_health = 100.0f;
};
