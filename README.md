# Book Management App

A small web app for keeping a list of books. You can add books, search them, filter them by price, sort them and delete them. I built it with Node.js, Express and SQLite for a university lab at Harokopio University of Athens.

![Searching and filtering books](docs/search.png)

## Run it

You need Node.js 20.17 or newer.

```bash
npm install
npm start
```

Then open <http://localhost:3000>. The first time, the app makes its own database from `books.sample.sqlite`, which has 20 books. To start again from the sample, stop the app and delete `books.sqlite`.

Run the tests with `npm test`. They use their own temporary database.

## API

| Request | What it does |
|---|---|
| `GET /books/` | All books |
| `GET /books/:keyword` | Search in title, author and genre |
| `GET /books/filter/params?keyword=&minPrice=&maxPrice=&sortOrder=` | Filter by price and sort (`asc` or `desc`) |
| `POST /books/` | Add a book: `author`, `title`, `genre`, `price` |
| `DELETE /books/:id` | Delete a book |

There is no login, so it is meant to run on your own computer.

## Changes since the coursework version

- **Price filter:** a range like 5 to 10 was refused, because the prices were compared as text.
- **SQL injection:** the sort order went directly into the SQL. Now only ascending or descending is possible.
- **Script injection:** a book title with HTML could run code in the page. Titles are now shown as plain text.
- **Private files:** the server let anyone download its code and its database. It now serves only the `public` folder.
- **Search text:** characters like `/`, `?` and `#` broke the search.
- **Deleting:** the list keeps your search and filter after you delete a book.
- **Install on Linux:** the file was named `Package.json`, which npm does not find there.
- Newer package versions, and automated tests.

Tested on Linux with Node.js 22, and in Chrome.

## Author

Alex Aratos
