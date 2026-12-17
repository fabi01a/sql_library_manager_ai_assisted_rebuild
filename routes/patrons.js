'use strict';

const express = require('express');
const { Patron, Sequelize, sequelize } = require('../models');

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

function isValidPatronId(id) {
  return /^[1-9]\d*$/.test(id) && Number.isSafeInteger(Number(id));
}

function createPatronNotFoundError() {
  const err = new Error('Patron not found.');
  err.status = 404;
  return err;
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
            { first_name: { [Sequelize.Op.like]: searchPattern } },
            { last_name: { [Sequelize.Op.like]: searchPattern } },
            { address: { [Sequelize.Op.like]: searchPattern } },
            { email: { [Sequelize.Op.like]: searchPattern } },
            Sequelize.where(
              Sequelize.cast(Sequelize.col('library_id'), 'TEXT'),
              { [Sequelize.Op.like]: searchPattern }
            ),
            Sequelize.where(
              Sequelize.cast(Sequelize.col('zip_code'), 'TEXT'),
              { [Sequelize.Op.like]: searchPattern }
            )
          ]
        }
      : undefined;
    const queryOptions = {
      attributes: ['id', 'first_name', 'last_name', 'address', 'email', 'library_id', 'zip_code'],
      raw: true,
      where,
      limit: PAGE_LIMIT,
      offset: Math.min((requestedPage - 1) * PAGE_LIMIT, Number.MAX_SAFE_INTEGER),
      order: [['id', 'ASC']]
    };

    let result = await Patron.findAndCountAll(queryOptions);
    const totalPages = Math.ceil(result.count / PAGE_LIMIT);
    const currentPage = totalPages > 0 ? Math.min(requestedPage, totalPages) : 1;

    if (totalPages > 0 && currentPage !== requestedPage) {
      result = await Patron.findAndCountAll({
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

    res.render('patrons/all_patrons', {
      title: 'Patrons',
      patrons: result.rows,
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
  res.render('patrons/new_patron', { title: 'New Patron', values: {} });
});

router.get('/:id', async function(req, res, next) {
  const { id } = req.params;

  if (!isValidPatronId(id)) return next(createPatronNotFoundError());

  try {
    const patron = await Patron.findByPk(id);
    if (!patron) return next(createPatronNotFoundError());

    const values = {
      first_name: patron.first_name,
      last_name: patron.last_name,
      address: patron.address,
      email: patron.email,
      zip_code: patron.zip_code
    };
    res.render('patrons/update_patron', { title: 'Update Patron', patron, values });
  } catch (err) {
    next(err);
  }
});

router.put('/:id', async function(req, res, next) {
  const { id } = req.params;
  if (!isValidPatronId(id)) return next(createPatronNotFoundError());

  const { first_name, last_name, address, email, zip_code } = req.body || {};
  const values = { first_name, last_name, address, email, zip_code };
  let patron;

  try {
    patron = await Patron.findByPk(id);
    if (!patron) return next(createPatronNotFoundError());

    await patron.update({ first_name, last_name, address, email, zip_code });
    return res.redirect('/patrons');
  } catch (err) {
    if (err instanceof Sequelize.ValidationError && patron) {
      const errors = err.errors.map(validationError => validationError.message);
      if (err instanceof Sequelize.UniqueConstraintError && errors.length === 0) {
        errors.push('A patron with this library ID already exists.');
      }

      return res.status(400).render('patrons/update_patron', {
        title: 'Update Patron',
        patron,
        values,
        errors
      });
    }

    next(err);
  }
});

router.post('/new', async function(req, res, next) {
  const { first_name, last_name, address, email, zip_code } = req.body || {};
  const values = { first_name, last_name, address, email, zip_code };

  try {
    await sequelize.transaction(
      { type: Sequelize.Transaction.TYPES.IMMEDIATE },
      async transaction => {
        const lastPatron = await Patron.findOne({
          attributes: ['id', 'library_id'],
          order: [['id', 'DESC']],
          raw: true,
          transaction
        });
        const library_id = lastPatron ? Number(lastPatron.library_id) + 1 : 1001;

        if (!Number.isSafeInteger(library_id)) {
          throw new Error('Unable to generate a valid library ID.');
        }

        await Patron.create({ ...values, library_id }, { transaction });
      }
    );
    res.redirect('/patrons');
  } catch (err) {
    if (err instanceof Sequelize.ValidationError) {
      const errors = err.errors.map(validationError => validationError.message);
      if (err instanceof Sequelize.UniqueConstraintError && errors.length === 0) {
        errors.push('A patron with this library ID already exists.');
      }

      return res.status(400).render('patrons/new_patron', {
        title: 'New Patron',
        errors,
        values
      });
    }

    next(err);
  }
});

module.exports = router;
