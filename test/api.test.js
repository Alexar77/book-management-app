const { test, before, after } = require('node:test');
const assert = require('node:assert');
const { spawn } = require('node:child_process');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const port = 3917;
const base = `http://localhost:${port}`;
const folder = fs.mkdtempSync(path.join(os.tmpdir(), 'books-'));
let server;

// Every run uses its own copy of the sample database
before(async () => {
    server = spawn(process.execPath, [path.join(__dirname, '..', 'server.js')], {
        env: { ...process.env, PORT: port, DB_FILE: path.join(folder, 'test.sqlite') },
    });
    for (let i = 0; i < 50; i++) {
        try { await fetch(`${base}/books/`); return; } catch { await new Promise((r) => setTimeout(r, 100)); }
    }
    throw new Error('The server did not start');
});
after(() => {
    server.kill();
    fs.rmSync(folder, { recursive: true, force: true });
});

const get = async (url) => (await fetch(base + url)).json();
const add = (book) => fetch(`${base}/books/`, {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(book),
});

test('lists the sample books', async () => {
    assert.strictEqual((await get('/books/')).length, 20);
});

test('searches in title, author and genre', async () => {
    assert.strictEqual((await get('/books/Orwell'))[0].title, 'Animal Farm');
    assert.strictEqual((await get('/books/Satire')).length, 3);
});

test('adds a book, refuses the same title, deletes it', async () => {
    const book = { author: 'Test', title: 'What? 100% / #1', genre: 'Drama', price: 5 };
    const { bookId } = await (await add(book)).json();
    assert.strictEqual((await add(book)).status, 400);
    assert.strictEqual((await get(`/books/${encodeURIComponent(book.title)}`)).length, 1);
    assert.strictEqual((await fetch(`${base}/books/${bookId}`, { method: 'DELETE' })).status, 200);
    assert.strictEqual((await fetch(`${base}/books/${bookId}`, { method: 'DELETE' })).status, 404);
});

test('refuses invalid books', async () => {
    for (const price of [0, -1, 'abc', null]) {
        assert.strictEqual((await add({ author: 'a', title: 't', genre: 'g', price })).status, 400);
    }
    assert.strictEqual((await add({ author: ' ', title: 't', genre: 'g', price: 5 })).status, 400);
});

test('filters by price and sorts', async () => {
    const prices = (await get('/books/filter/params?minPrice=9&maxPrice=11&sortOrder=desc')).map((b) => b.price);
    assert.ok(prices.length > 0 && prices.every((p) => p >= 9 && p <= 11));
    assert.deepStrictEqual(prices, [...prices].sort((a, b) => b - a));
    assert.strictEqual((await fetch(`${base}/books/filter/params?minPrice=abc`)).status, 400);
});

test('does not run SQL from the sort order', async () => {
    const all = await get('/books/filter/params');
    const books = await get(`/books/filter/params?sortOrder=${encodeURIComponent('asc limit 1')}`);
    assert.strictEqual(books.length, all.length);
});

test('does not serve the code or the database', async () => {
    for (const file of ['server.js', 'books.sqlite', 'books.sample.sqlite', 'package.json']) {
        assert.strictEqual((await fetch(`${base}/${file}`)).status, 404);
    }
    assert.strictEqual((await fetch(base)).status, 200);
});
