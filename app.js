var express = require('express');
var path = require('path');
var cookieParser = require('cookie-parser');
var logger = require('morgan');
var methodOverride = require('method-override');
var sequelize = require('./models').sequelize;

var indexRouter = require('./routes/index');
var usersRouter = require('./routes/users');
var booksRouter = require('./routes/books');
var patronsRouter = require('./routes/patrons');

var app = express();

(async function() {
  try {
    await sequelize.sync();
    await sequelize.authenticate();
    console.log('Database connection established successfully.');
  } catch (error) {
    console.error('Database initialization failed:', error);
  }
})();

// view engine setup
app.set('views', path.join(__dirname, 'views'));
app.set('view engine', 'pug');

app.use(logger('dev'));
app.use(express.json());
app.use(express.urlencoded({ extended: false }));
app.use(methodOverride('_method'));
app.use(cookieParser());
app.use(express.static(path.join(__dirname, 'public')));

app.use('/', indexRouter);
app.use('/users', usersRouter);
app.use('/books', booksRouter);
app.use('/patrons', patronsRouter);

// catch 404 and forward to error handler
app.use(function(req, res, next) {
  var err = new Error("Sorry! We couldn't find the page you were looking for.");
  err.status = 404;
  next(err);
});

// error handler
app.use(function(err, req, res, next) {
  err.status = err.status || 500;
  err.message = err.message || 'An unexpected error occurred. Please try again later.';
  console.error(err.status, err.message);
  res.status(err.status);
  res.render('error', { err });
});

module.exports = app;
