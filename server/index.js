import express from "express";
import bodyParser from "body-parser";
import pg from "pg";
import env from "dotenv"
import session from "express-session";
import cookieParser from "cookie-parser";
import cors from "cors";
import passport from "passport";
import GoogleStrategy from "passport-google-oauth20";

env.config();

const app = express();
const port = 3000;

const db = new pg.Client({
    user: "postgres",
    host: "localhost",
    database: "yprod",
    password: process.env.DB_PASSWORD,
    port: 5433,
  });
db.connect();

app.use(bodyParser.urlencoded({ extended: true }));
app.use(express.static("public"));
app.use(cookieParser());
app.use(session({
  secret: 'your-secret-key',
  resave: false,
  saveUninitialized: true,
  rolling: true,
  cookie: { 
    secure: false, 
    maxAge: 3600000
} // Set secure to true in production with HTTPS
}));
app.use(passport.initialize());
app.use(passport.session());
app.use(cors({
    origin: ["http://localhost:5173"],
    credentials: true
}));

passport.use(
    new GoogleStrategy(
        {
            clientID: process.env.CLIENT_ID,
            clientSecret: process.env.CLIENT_SECRET,
            callbackURL: "/auth/google/callback",
            scope: ["profile","email"]
        },
        async function (accessToken,refreshToken,profile,callback) {
            let email = profile.emails[0].value;
            let user = (await db.query("select * from users where email=$1",[email])).rows;
            if (user.length == 0) {
                user = (await db.query("insert into users(email) values ($1) RETURNING id;",[email])).rows;
            }
            // console.log("TEST");
            // console.log(profile);
            callback(null,{id: user[0].id});
        }
    )
)

passport.serializeUser(async (user,done) => {
    console.log(user);
    done(null,user.id);
})

passport.deserializeUser(async (user,done) => {
    // let user_id = (await db.query("select id from users where email=$1;",[user.emails[0].value])).rows[0].id;
    // console.log(user);
    done(null,user);
})

app.get("/",(req,res) => {
    res.send("Hello World");
})

app.get("/auth/google", passport.authenticate("google", {
  scope: ["profile", "email"]
}));

app.get("/auth/google/callback",
    passport.authenticate("google",{
        successRedirect: "http://localhost:5173",
        failureRedirect: "/login/failed"
    })
)

app.get("/login/failed",(req,res) => {
    res.status(401).json({
        error: true,
        message: "Log in failure"
    })
})

app.get('/get-user',(req,res) => {
    console.log(req.user);
    if (req.user) {
        res.json({error: false, user: req.user});
    } else {
        res.json({error: true, message: "UNF"});
    }
})

app.listen(port,() => {
    console.log(`Server listening on http://localhost:${port}`)
})