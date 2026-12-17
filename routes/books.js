'use strict';

const express = require('express');
const { Book, Sequelize } = require('../models');

const router = express.Router();
const PAGE_LIMIT = 10;

function parsePageNumber(value) {
  if (typeof value !== 'string' || !/^\d+$/.test(value)) return 1;

  const page = Number(value);
  return Number.isSafeInteger(page) && page > 0 ? page : 1;
}

function buildPageUrl(searchTerm, page) {
  const params = new URLSearchParams({ searchTerm, page: String(page) });
  return `?${params.toString()}`;
}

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
    const searchTerm = typeof req.query.searchTerm === 'string'
      ? req.query.searchTerm.trim()
      : '';
    const requestedPage = parsePageNumber(req.query.page);
    const searchPattern = `%${searchTerm}%`;
    const where = searchTerm
      ? {
          [Sequelize.Op.or]: [
            { title: { [Sequelize.Op.like]: searchPattern } },
            { author: { [Sequelize.Op.like]: searchPattern } },
            { genre: { [Sequelize.Op.like]: searchPattern } },
            Sequelize.where(
              Sequelize.cast(Sequelize.col('first_published'), 'TEXT'),
              { [Sequelize.Op.like]: searchPattern }
            )
          ]
        }
      : undefined;
    const queryOptions = {
      where,
      limit: PAGE_LIMIT,
      offset: Math.min((requestedPage - 1) * PAGE_LIMIT, Number.MAX_SAFE_INTEGER),
      order: [['id', 'ASC']]
    };

    let result = await Book.findAndCountAll(queryOptions);
    const totalPages = Math.ceil(result.count / PAGE_LIMIT);
    const currentPage = totalPages > 0 ? Math.min(requestedPage, totalPages) : 1;

    if (totalPages > 0 && currentPage !== requestedPage) {
      result = await Book.findAndCountAll({
        ...queryOptions,
        offset: (currentPage - 1) * PAGE_LIMIT
      });
    }

    const paginationPages = Array.from({ length: totalPages }, (_, index) => {
      const page = index + 1;
      return {
        page,
        href: buildPageUrl(searchTerm, page),
        active: page === currentPage
      };
    });

    res.render('books/all_books', {
      title: 'Books',
      books: result.rows,
      searchTerm,
      paginationPages,
      previousPageUrl: currentPage > 1 ? buildPageUrl(searchTerm, currentPage - 1) : null,
      nextPageUrl: currentPage < totalPages ? buildPageUrl(searchTerm, currentPage + 1) : null
    });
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
