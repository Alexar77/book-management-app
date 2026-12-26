const express = require('express');
const bodyParser = require('body-parser');
const sqlite3 = require('sqlite3').verbose();

const app = express();
const port = 3000;

// Middleware
const path = require("path");
app.use(bodyParser.json());
app.use(express.static(path.join(__dirname)));

// Database setup
const db = new sqlite3.Database('./books.sqlite', (err) => {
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
    const { author, title, genre, price } = req.body;
    if (!author || !title || !genre || isNaN(price) || price <= 0) {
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
    let query = `SELECT * FROM books WHERE 1=1`;
    let params = [];

    if (keyword) {
        query += ` AND (title LIKE ? OR author LIKE ? OR genre LIKE ?)`;
        keyword = `%${keyword}%`;
        params.push(keyword, keyword, keyword);
    }

    if (minPrice) {
        query += ` AND price >= ?`;
        params.push(minPrice);
    } else {
        query += ` AND price >= 0`;
    }

    if (maxPrice) {
        query += ` AND price <= ?`;
        params.push(maxPrice);
    }

    if (sortOrder) {
        query += ` ORDER BY price ${sortOrder.toUpperCase()}`;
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
