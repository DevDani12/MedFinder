require('dotenv').config();
const { PrismaClient } = require('@prisma/client');
const p = new PrismaClient();
p.$queryRawUnsafe('SELECT NOW()')
  .then(r => console.log('OK:', JSON.stringify(r)))
  .catch(e => console.log('ERR:', e.message))
  .finally(() => p.$disconnect());
