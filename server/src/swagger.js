module.exports = {
  openapi: '3.0.3',
  info: {
    title: 'Restful Fire API',
    version: '1.0.0',
    description: 'Car parking management API for the RESTful practical.',
  },
  servers: [
    {
      url: 'http://localhost:4000/api',
      description: 'Local server',
    },
  ],
  components: {
    securitySchemes: {
      bearerAuth: {
        type: 'http',
        scheme: 'bearer',
        bearerFormat: 'JWT',
      },
    },
  },
  security: [{ bearerAuth: [] }],
  paths: {
    '/auth/signup': {
      post: {
        summary: 'Create a user account',
        tags: ['Auth'],
      },
    },
    '/auth/login': {
      post: {
        summary: 'Log a user in',
        tags: ['Auth'],
      },
    },
    '/parkings': {
      get: {
        summary: 'List parkings',
        tags: ['Parking'],
      },
      post: {
        summary: 'Create parking',
        tags: ['Parking'],
      },
    },
    '/entries': {
      get: {
        summary: 'List car entries',
        tags: ['Entries'],
      },
      post: {
        summary: 'Register a car entry',
        tags: ['Entries'],
      },
    },
    '/entries/{id}/exit': {
      post: {
        summary: 'Register car exit and generate bill',
        tags: ['Entries'],
      },
    },
    '/reports/outgoing': {
      get: {
        summary: 'Outgoing cars report',
        tags: ['Reports'],
      },
    },
    '/reports/entered': {
      get: {
        summary: 'Entered cars report',
        tags: ['Reports'],
      },
    },
  },
};

