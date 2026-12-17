'use strict';

module.exports = (sequelize, DataTypes) => {
  const Patron = sequelize.define('Patron', {
    id: {
      type: DataTypes.INTEGER,
      primaryKey: true,
      autoIncrement: true
    },
    first_name: {
      type: DataTypes.STRING,
      allowNull: false,
      validate: {
        notEmpty: {
          msg: 'First name cannot be empty.'
        }
      }
    },
    last_name: {
      type: DataTypes.STRING,
      allowNull: false,
      validate: {
        notEmpty: {
          msg: 'Last name cannot be empty.'
        }
      }
    },
    address: DataTypes.STRING,
    email: {
      type: DataTypes.STRING,
      allowNull: false,
      validate: {
        notEmpty: {
          msg: 'Email cannot be empty.'
        }
      }
    },
    library_id: {
      type: DataTypes.INTEGER,
      allowNull: false,
      unique: {
        name: 'patrons_library_id_unique',
        msg: 'Library ID must be unique.'
      },
      validate: {
        isUnique: async function(value) {
          const existingPatron = await Patron.findOne({
            where: { library_id: value },
            attributes: ['id']
          });

          if (existingPatron && existingPatron.id !== this.id) {
            throw new Error('Library ID must be unique.');
          }
        }
      }
    },
    zip_code: DataTypes.INTEGER
  }, {
    tableName: 'patrons',
    timestamps: false
  });

  return Patron;
};
