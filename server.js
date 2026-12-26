const fs = require('fs');
const path = require('path');
const express = require('express');
const bodyParser = require('body-parser');
const sqlite3 = require('sqlite3').verbose();

const app = express();
const port = process.env.PORT || 3000;

// Middleware
app.use(bodyParser.json());
// Only the public folder is served, so the code and the database stay private
app.use(express.static(path.join(__dirname, 'public')));

// Database setup. The first time, it starts as a copy of the sample books
const dbFile = process.env.DB_FILE || path.join(__dirname, 'books.sqlite');
if (!fs.existsSync(dbFile)) {
    fs.copyFileSync(path.join(__dirname, 'books.sample.sqlite'), dbFile);
}
const db = new sqlite3.Database(dbFile, (err) => {
    if (err) {
        console.error('Error opening database:', err);
    } else {
        console.log('Connected to the SQLite database.');
        db.run(`CREATE TABLE IF NOT EXISTS books (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            author VARCHAR(25) NOT NULL,
            title VARCHAR(40) NOT NULL UNIQUE,
            genre VARCHAR(20) NOT NULL,
            price REAL NOT NULL
        )`);
    }
});

// Add a new book
app.post('/books/', (req, res) => {
    const { author, title, genre } = req.body;
    const price = Number(req.body.price);
    const isText = (value) => typeof value === 'string' && value.trim() !== '';
    if (!isText(author) || !isText(title) || !isText(genre) || !Number.isFinite(price) || price <= 0) {
        return res.status(400).json({ message: 'Invalid input data' });
    }

    // Check for duplicate title
    const checkQuery = `SELECT * FROM books WHERE title = ?`;
    db.get(checkQuery, [title], (err, row) => {
        if (err) {
            return res.status(500).json({ message: 'Error checking for duplicate title' });
        }

        if (row) {
            return res.status(400).json({ message: 'A book with this title already exists' });
        }

        // Find the lowest possible available ID
        const idQuery = `
            SELECT COALESCE(MIN(id + 1), 1) AS id
            FROM (
                SELECT id
                FROM books
                UNION
                SELECT 0
            ) AS ids
            WHERE id + 1 NOT IN (SELECT id FROM books)
        `;
        
        db.get(idQuery, [], (err, row) => {
            if (err) {
                return res.status(500).json({ message: 'Error finding available ID' });
            }

            const availableId = row.id;

            const insertQuery = `INSERT INTO books (id, author, title, genre, price) VALUES (?, ?, ?, ?, ?)`;
            db.run(insertQuery, [availableId, author, title, genre, price], function (err) {
                if (err) {
                    return res.status(500).json({ message: 'Error adding book' });
                }
                res.json({ message: 'Book added successfully', bookId: availableId });
            });
        });
    });
});

// Show all books
app.get('/books/', (req, res) => {
    const query = `SELECT * FROM books`;
    db.all(query, (err, rows) => {
        if (err) {
            return res.status(500).json({ message: 'Error retrieving books' });
        }
        res.json(rows);
    });
});

// Search books by keyword
app.get('/books/:keyword', (req, res) => {
    const keyword = req.params.keyword;
    const query = `SELECT * FROM books WHERE title LIKE ? OR author LIKE ? OR genre LIKE ?`;
    db.all(query, [`%${keyword}%`, `%${keyword}%`, `%${keyword}%`], (err, rows) => {
        if (err) {
            return res.status(500).json({ message: 'Error retrieving books' });
        }
        res.json(rows);
    });
});

// Filter, sort, and search books
app.get('/books/filter/params', (req, res) => {
    let { keyword, minPrice, maxPrice, sortOrder } = req.query;

    if ([minPrice, maxPrice].some((price) => price && !Number.isFinite(Number(price)))) {
        return res.status(400).json({ message: 'Invalid price range' });
    }

    let query = `SELECT * FROM books WHERE 1=1`;
    let params = [];

    if (keyword) {
        query += ` AND (title LIKE ? OR author LIKE ? OR genre LIKE ?)`;
        keyword = `%${keyword}%`;
        params.push(keyword, keyword, keyword);
    }

    if (minPrice) {
        query += ` AND price >= ?`;
        params.push(Number(minPrice));
    } else {
        query += ` AND price >= 0`;
    }

    if (maxPrice) {
        query += ` AND price <= ?`;
        params.push(Number(maxPrice));
    }

    // The order is never copied from the request into the SQL
    if (sortOrder) {
        query += String(sortOrder).toLowerCase() === 'desc' ? ' ORDER BY price DESC' : ' ORDER BY price ASC';
    }

    db.all(query, params, (err, rows) => {
        if (err) {
            return res.status(500).json({ message: 'Error retrieving books' });
        }
        res.json(rows);
    });
});



// Delete a book
app.delete('/books/:id', (req, res) => {
    const id = req.params.id;

    // Check if the book exists
    const checkQuery = `SELECT * FROM books WHERE id = ?`;
    db.get(checkQuery, [id], (err, row) => {
        if (err) {
            return res.status(500).json({ message: 'Error checking book existence' });
        }

        if (!row) {
            return res.status(404).json({ message: 'Book not found' });
        }

        // If the book exists, proceed to delete
        const deleteQuery = `DELETE FROM books WHERE id = ?`;
        db.run(deleteQuery, [id], function (err) {
            if (err) {
                return res.status(500).json({ message: 'Error deleting book' });
            }

            res.json({ message: 'Book deleted successfully' });
        });
    });
});

// Start the server
app.listen(port, () => {
    console.log(`Server running at http://localhost:${port}/`);
});
