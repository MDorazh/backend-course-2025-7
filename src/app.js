require('dotenv').config(); // Обов'язково першим рядком
const express = require('express');
const fs = require('fs');
const path = require('path');
const multer = require('multer');
const swaggerUi = require('swagger-ui-express');
const swaggerJsdoc = require('swagger-jsdoc');
const pool = require('./config/db'); // Твоє підключення до Postgres

// Налаштування беремо зі змінних оточення (.env)
const PORT = process.env.PORT || 3000;
const DB_HOST = process.env.DB_HOST || 'localhost';
const UPLOADS_DIR = process.env.UPLOADS_DIR || 'uploads';

// Створюємо папку для завантажень, якщо її немає
if (!fs.existsSync(UPLOADS_DIR)) {
  fs.mkdirSync(UPLOADS_DIR, { recursive: true });
}

const app = express();
const upload = multer({ dest: UPLOADS_DIR });

app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Налаштування Swagger документації
const swaggerOptions = {
  definition: {
    openapi: '3.0.0',
    info: {
      title: 'Inventory API with Docker',
      version: '1.0.0',
      description: 'API Documentation for Lab 7 (Docker + Postgres)',
    },
    servers: [{ url: `http://localhost:${PORT}` }],
    paths: {
      '/inventory': { get: { summary: 'Список речей', responses: { 200: { description: 'OK' } } } },
      '/register': { post: { summary: 'Реєстрація', responses: { 201: { description: 'Created' } } } }
    }
  },
  apis: [] 
};

const swaggerDocs = swaggerJsdoc(swaggerOptions);
app.use('/api-docs', swaggerUi.serve, swaggerUi.setup(swaggerDocs));

// Роути для HTML-форм
app.get('/RegisterForm.html', (req, res) => res.sendFile(path.resolve('RegisterForm.html')));
app.get('/SearchForm.html', (req, res) => res.sendFile(path.resolve('SearchForm.html')));

// 1. Отримання всього списку інвентаря з БД
app.get('/inventory', async (req, res) => {
  try {
    const result = await pool.query('SELECT * FROM items ORDER BY id ASC');
    const list = result.rows.map(item => ({
      id: item.id.toString(), // приводимо до стрінги, як було в лабі 6
      inventory_name: item.title,
      description: item.description,
      photo: item.photo,
      photo_url: item.photo ? `http://localhost:${PORT}/inventory/${item.id}/photo` : null
    }));
    res.json(list);
  } catch (err) {
    console.error(err);
    res.status(500).send('Internal Server Error');
  }
});

// 2. Реєстрація нового предмету (INSERT в БД)
app.post('/register', upload.single('photo'), async (req, res) => {
  const { inventory_name, description } = req.body;
  if (!inventory_name) return res.status(400).send('Bad Request');
  
  const photo = req.file ? req.file.filename : null;

  try {
    const result = await pool.query(
      'INSERT INTO items (title, description, photo) VALUES ($1, $2, $3) RETURNING *',
      [inventory_name, description || '', photo]
    );
    
    const createdItem = result.rows[0];
    res.status(201).json({
      id: createdItem.id.toString(),
      inventory_name: createdItem.title,
      description: createdItem.description,
      photo: createdItem.photo
    });
  } catch (err) {
    console.error(err);
    res.status(500).send('Internal Server Error');
  }
});

// 3. Отримання конкретного предмету за ID
app.get('/inventory/:id', async (req, res) => {
  try {
    const result = await pool.query('SELECT * FROM items WHERE id = $1', [req.params.id]);
    if (result.rows.length === 0) return res.status(404).send('Not Found');
    
    const item = result.rows[0];
    res.json({
      id: item.id.toString(),
      inventory_name: item.title,
      description: item.description,
      photo: item.photo,
      photo_url: item.photo ? `http://localhost:${PORT}/inventory/${item.id}/photo` : null
    });
  } catch (err) {
    console.error(err);
    res.status(500).send('Internal Server Error');
  }
});

// 4. Оновлення предмету за ID (UPDATE в БД)
app.put('/inventory/:id', async (req, res) => {
  const { inventory_name, description } = req.body;
  try {
    // Спочатку перевіримо, чи він існує
    const checkResult = await pool.query('SELECT * FROM items WHERE id = $1', [req.params.id]);
    if (checkResult.rows.length === 0) return res.status(404).send('Not Found');

    const currentItem = checkResult.rows[0];
    const newTitle = inventory_name || currentItem.title;
    const newDesc = description !== undefined ? description : currentItem.description;

    const updateResult = await pool.query(
      'UPDATE items SET title = $1, description = $2 WHERE id = $3 RETURNING *',
      [newTitle, newDesc, req.params.id]
    );

    const updated = updateResult.rows[0];
    res.json({
      id: updated.id.toString(),
      inventory_name: updated.title,
      description: updated.description,
      photo: updated.photo
    });
  } catch (err) {
    console.error(err);
    res.status(500).send('Internal Server Error');
  }
});

// 5. Видалення предмету за ID (DELETE з БД)
app.delete('/inventory/:id', async (req, res) => {
  try {
    const result = await pool.query('DELETE FROM items WHERE id = $1', [req.params.id]);
    if (result.rowCount === 0) return res.status(404).send('Not Found');
    res.status(200).send('Deleted');
  } catch (err) {
    console.error(err);
    res.status(500).send('Internal Server Error');
  }
});

// 6. Отримання фотографії предмета
app.get('/inventory/:id/photo', async (req, res) => {
  try {
    const result = await pool.query('SELECT photo FROM items WHERE id = $1', [req.params.id]);
    if (result.rows.length === 0 || !result.rows[0].photo) return res.status(404).send('Not Found');
    
    res.setHeader('Content-Type', 'image/jpeg');
    res.sendFile(path.resolve(UPLOADS_DIR, result.rows[0].photo));
  } catch (err) {
    console.error(err);
    res.status(500).send('Internal Server Error');
  }
});

// 7. Пошук предмета
app.post('/search', async (req, res) => {
  const { id, has_photo } = req.body;
  try {
    const result = await pool.query('SELECT * FROM items WHERE id = $1', [id]);
    if (result.rows.length === 0) return res.status(404).send('Not Found');

    const item = result.rows[0];
    let responseObj = {
      id: item.id.toString(),
      inventory_name: item.title,
      description: item.description,
      photo: item.photo
    };

    if (has_photo === 'on' && item.photo) {
      responseObj.photo_url = `http://localhost:${PORT}/inventory/${item.id}/photo`;
    }
    res.json(responseObj);
  } catch (err) {
    console.error(err);
    res.status(500).send('Internal Server Error');
  }
});

// Обробка непідтримуваних методів
app.use((req, res) => {
  res.status(405).send('Method Not Allowed');
});

app.listen(PORT, () => {
  console.log(`Server: http://localhost:${PORT}/`);
  console.log(`Swagger: http://localhost:${PORT}/api-docs`);
});