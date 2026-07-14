const { Sequelize } = require('sequelize');
const path = require('path');

/*
  Usamos SQLite para desarrollo: cero configuracion, se crea un archivo local.
  Para PRODUCCION cambiá a Postgres / Supabase asi:

    const sequelize = new Sequelize(process.env.DATABASE_URL, {
      dialect: 'postgres',
      logging: false,
    });

  El resto del codigo (modelos, controladores) queda igual.
*/
const sequelize = new Sequelize({
  dialect: 'sqlite',
  storage: path.join(__dirname, '..', 'clinica.sqlite'),
  logging: false,
});

module.exports = sequelize;
