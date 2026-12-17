'use strict';

const express = require('express');
const { Book, Sequelize } = require('../models');

const router = express.Router();

function isValidBookId(id) {
  return /^[1-9]\d*$/.test(id) && Number.isSafeInteger(Number(id));
}

function createBookNotFoundError() {
  const err = new Error('Book not found.');
  err.status = 404;
  return err;
}

function normalizeOptionalInteger(value) {
  if (typeof value !== 'string') return value;

  const trimmedValue = value.trim();
  return trimmedValue === '' ? null : trimmedValue;
}

router.get('/', async function(req, res, next) {
  try {
    const books = await Book.findAll();
    res.render('books/all_books', { title: 'Books', books });
  } catch (err) {
    next(err);
  }
});

router.get('/new', function(req, res, next) {
  res.render('books/new_book', { title: 'New Book', values: {} });
});

router.get('/:id', async function(req, res, next) {
  const { id } = req.params;

  if (!isValidBookId(id)) return next(createBookNotFoundError());

  try {
    const book = await Book.findByPk(id);
    if (!book) return next(createBookNotFoundError());

    const values = {
      title: book.title,
      author: book.author,
      genre: book.genre,
      first_published: book.first_published
    };
    res.render('books/update_book', { title: 'Update Book', book, values });
  } catch (err) {
    next(err);
  }
});

router.put('/:id', async function(req, res, next) {
  const { id } = req.params;
  if (!isValidBookId(id)) return next(createBookNotFoundError());

  const { title, author, genre, first_published } = req.body || {};
  const values = { title, author, genre, first_published };
  const normalizedFirstPublished = normalizeOptionalInteger(first_published);
  let book;

  try {
    book = await Book.findByPk(id);
    if (!book) return next(createBookNotFoundError());

    await book.update({ title, author, genre, first_published: normalizedFirstPublished });
    res.redirect('/books');
  } catch (err) {
    if (err instanceof Sequelize.ValidationError && book) {
      return res.status(400).render('books/update_book', {
        title: 'Update Book',
        book,
        values,
        errors: err.errors.map(validationError => validationError.message)
      });
    }

    next(err);
  }
});

router.post('/new', async function(req, res, next) {
  const { title, author, genre, first_published } = req.body || {};
  const values = { title, author, genre, first_published };
  const normalizedFirstPublished = normalizeOptionalInteger(first_published);

  try {
    await Book.create({ title, author, genre, first_published: normalizedFirstPublished });
    res.redirect('/books');
  } catch (err) {
    if (err instanceof Sequelize.ValidationError) {
      return res.status(400).render('books/new_book', {
        title: 'New Book',
        errors: err.errors.map(validationError => validationError.message),
        values
      });
    }

    next(err);
  }
});

module.exports = router;
