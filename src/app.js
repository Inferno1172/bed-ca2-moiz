// ==================================================
// IMPORTS AND APP SETUP
// ==================================================
const express = require("express");
const app = express();
const errorHandler = require("./middleware/errorHandler");

// enable parsing JSON and URL-encoded bodies
app.use(express.json());
app.use(express.urlencoded({ extended: false }));

// //////////////////////////////////////////////////////
// SETUP STATIC FILES
// //////////////////////////////////////////////////////
app.use(express.static('public'));


// ==================================================
// ROUTES
// ==================================================
const mainRoutes = require("./routes/mainRoutes");
app.use("/api", mainRoutes);


// ==================================================
// ERROR HANDLING
// ==================================================
app.use(errorHandler);

// ==================================================
// EXPORT APP
// ==================================================
module.exports = app;
