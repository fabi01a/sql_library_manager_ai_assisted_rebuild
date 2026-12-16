'use strict';

const express = require('express');
const { Book, Sequelize } = require('../models');

const router = express.Router();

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

router.post('/new', async function(req, res, next) {
  const { title, author, genre, first_published } = req.body || {};
  const values = { title, author, genre, first_published };

  try {
    await Book.create({ title, author, genre, first_published });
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
