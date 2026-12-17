'use strict';

const express = require('express');
const { Patron, Sequelize, sequelize } = require('../models');

const router = express.Router();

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
    const patrons = await Patron.findAll({
      attributes: ['id', 'first_name', 'last_name', 'address', 'email', 'library_id', 'zip_code'],
      raw: true
    });
    res.render('patrons/all_patrons', { title: 'Patrons', patrons });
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
