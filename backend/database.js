import sqlite3 from 'sqlite3';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const dbPath = path.resolve(__dirname, 'database.sqlite');

const db = new sqlite3.Database(dbPath, (err) => {
  if (err) {
    console.error('Error connecting to database:', err.message);
  } else {
    console.log('Connected to SQLite database at:', dbPath);
  }
});

export const initDb = () => {
  return new Promise((resolve, reject) => {
    const query = `
      CREATE TABLE IF NOT EXISTS reviews (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        filename TEXT NOT NULL,
        language TEXT NOT NULL,
        code_content TEXT NOT NULL,
        static_analysis TEXT NOT NULL,
        ai_analysis TEXT NOT NULL,
        created_at TEXT NOT NULL
      )
    `;
    db.run(query, (err) => {
      if (err) {
        reject(err);
      } else {
        console.log('Database tables initialized');
        resolve();
      }
    });
  });
};

export const saveReview = (filename, language, codeContent, staticAnalysis, aiAnalysis) => {
  return new Promise((resolve, reject) => {
    const query = `
      INSERT INTO reviews (filename, language, code_content, static_analysis, ai_analysis, created_at)
      VALUES (?, ?, ?, ?, ?, ?)
    `;
    const createdAt = new Date().toISOString();
    const staticStr = JSON.stringify(staticAnalysis);
    const aiStr = JSON.stringify(aiAnalysis);

    db.run(query, [filename, language, codeContent, staticStr, aiStr, createdAt], function (err) {
      if (err) {
        reject(err);
      } else {
        resolve({
          id: this.lastID,
          filename,
          language,
          codeContent,
          staticAnalysis,
          aiAnalysis,
          createdAt
        });
      }
    });
  });
};

export const getReviewsHistory = () => {
  return new Promise((resolve, reject) => {
    const query = `
      SELECT id, filename, language, created_at 
      FROM reviews 
      ORDER BY id DESC
    `;
    db.all(query, [], (err, rows) => {
      if (err) {
        reject(err);
      } else {
        resolve(rows);
      }
    });
  });
};

export const getReviewById = (id) => {
  return new Promise((resolve, reject) => {
    const query = `
      SELECT * FROM reviews WHERE id = ?
    `;
    db.get(query, [id], (err, row) => {
      if (err) {
        reject(err);
      } else if (!row) {
        resolve(null);
      } else {
        resolve({
          id: row.id,
          filename: row.filename,
          language: row.language,
          codeContent: row.code_content,
          staticAnalysis: JSON.parse(row.static_analysis),
          aiAnalysis: JSON.parse(row.ai_analysis),
          createdAt: row.created_at
        });
      }
    });
  });
};

export const deleteReviewById = (id) => {
  return new Promise((resolve, reject) => {
    const query = `
      DELETE FROM reviews WHERE id = ?
    `;
    db.run(query, [id], function (err) {
      if (err) {
        reject(err);
      } else {
        resolve(this.changes > 0);
      }
    });
  });
};
