CREATE TABLE IF NOT EXISTS items (
    id SERIAL PRIMARY KEY,
    title VARCHAR(255) NOT NULL,
    description TEXT,
    photo VARCHAR(255),
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Очистимо старі дані, якщо вони були
TRUNCATE TABLE items RESTART IDENTITY;

-- Стартові дані для перевірки
INSERT INTO items (title, description, photo) VALUES 
('Перша річ', 'Опис першої речі з бази даних Docker', NULL),
('Друга річ', 'Опис другої речі з бази даних Docker', NULL);