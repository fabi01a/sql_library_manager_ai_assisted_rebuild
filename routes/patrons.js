'use strict';

const express = require('express');
const { Patron, Sequelize, sequelize } = require('../models');

const router = express.Router();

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
