// const swaggerJsdoc = require("swagger-jsdoc");
// const path = require("path");

// const options = {
//   definition: {
//     openapi: "3.0.0",
//     info: {
//       title: "QuickStyle API",
//       version: "1.0.0",
//       description: "Complete API documentation for QuickStyle backend",
//     },
//     servers: [
//       {
//         url: "http://localhost:5001", // must match your PORT
//         description: "Local Development Server",
//       },
//     ],
//     components: {
//       securitySchemes: {
//         bearerAuth: {
//           type: "http",
//           scheme: "bearer",
//           bearerFormat: "JWT",
//         },
//       },
//     },
//   },

//   // 🔥 THIS IS THE IMPORTANT PART
//   apis: [
//     path.resolve(__dirname, "../routes/*.js"),
//     path.resolve(__dirname, "../routes/**/*.js"),
//   ],
// };

// const swaggerSpec = swaggerJsdoc(options);

// // Debug (temporary)
// console.log("Swagger Loaded Paths:", Object.keys(swaggerSpec.paths || {}));

// module.exports = swaggerSpec;


const swaggerJsdoc = require('swagger-jsdoc');
const path = require('path');
const dotenv = require('dotenv');
dotenv.config();

const options = {
  definition: {
    openapi: '3.0.0',
    info: {
      title: 'E-Commerce API',
      version: '1.0.0',
      description: 'Complete API documentation for the E-Commerce Backend',
      contact: {
        name: 'API Support',
        email: 'support@example.com'
      }
    },
    servers: [
      {
        url: process.env.BACKEND_URL, // 👈 match your actual PORT
        description: 'Server'
      }
    ],
    components: {
      securitySchemes: {
        bearerAuth: {
          type: 'http',
          scheme: 'bearer',
          bearerFormat: 'JWT'
        }
      }
    }
  },

  // ✅ IMPORTANT FIX (absolute path)
  apis: [path.join(__dirname, '../routes/*.js')],
};

const swaggerSpec = swaggerJsdoc(options);

module.exports = swaggerSpec;
