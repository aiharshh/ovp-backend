// require('dotenv').config({path: './.env'})
// under scripts -> "dev": "nodemon -r dotenv/config --experimental-json-modules src/index.js" -> if we want to use import dotenv instead of require(config)

// import dotenv from "dotenv"
// dotenv.config({ path: './.env' })
import { app } from "./app.js"

import connectDB from "./db/index.js"
import { startViewFlushWorker } from "./utils/viewFlushWorker.js";

const port = process.env.PORT || 8000;

// imagine our backend as restaurant so our app(Express) is the chef which knows all the routes
// const server = app.listen is front door and opens port 8000 for customer to walk in
// if an app already using 800 so it 

connectDB()
.then(() => {
    const server = app.listen(port, () => {
        console.log(`Server is running at ${port}`);
        startViewFlushWorker();
    });
    // if 8000 port already in use
    server.on("error", (error) => {
        console.log("Server Error:", error);
        throw error;
    });
    // If a background Promise fails and nobody caught it, log the error, wait for current users to 
    // finish (server.close), and quit with process.exit(1) (1 = "I crashed, restart me!").
    process.on("unhandledRejection", (err) => {
        console.error("Unhandled Rejection:", err);
        server.close(() => process.exit(1));
    });
    // When Render deploys new code or restarts, it sends SIGTERM ("Hey, time to shut down!").
    //  server.close stops new users from entering, lets current requests finish,
    //  and quits with process.exit(0) (0 = "All good, clean exit!").
    
    process.on("SIGTERM", () => {
        server.close(() => process.exit(0));
    });
})
.catch((err)=> {
    console.log("MONGODB connection failed!!!", err);
})









/*
// This is the FIRST APPROACH - Everything is in one place that is the database connection is in one place
// and index.js is overwhelmed for connection but the better approach is to make a sepearte 
// folder named as db and do everything there itself
// in the first approach we created an IIFE

An IIFE (pronounced "iffy", standing for Immediately Invoked Function Expression) is a JavaScript function
that runs the exact moment it is defined. It is also known as a self-executing anonymous function.
 An IIFE wraps a function inside parentheses and adds an extra pair of parentheses at the end to trigger it. 

the below part is an IIFE -> ()()

// (function () {
//     console.log("I run right away!");
// })();



import express from "express"
const app = express()

( async() => {
    try{
        await mongoose.connect(`${process.env.MONGO_URI}/${DB_NAME}`)
        app.on("error", (error) => {
            console.log("ERROR: ", error);
            throw err
        })
        app.listen(process.env.PORT, () => {
            console.log(`App is Listening to PORT ${process.env.PORT}`);
        })
    }
    catch( error ){
        console.log("ERROR: ", error);
        throw err
    }
})()

*/