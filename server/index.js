import express from "express";
import bodyParser from "body-parser";
import pg from "pg";
import env from "dotenv"
import session from "express-session";
import cookieParser from "cookie-parser";
import cors from "cors";
import passport from "passport";
import GoogleStrategy from "passport-google-oauth20";
import pkg from "rrule";
const { RRule } = pkg;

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

async function getEventTimings(event, start, end, startDate, endDate) {
    let eventExceptions = (await db.query("select * from events_exception where date>=$1 and \
        date<=$2",[start, end])).rows;
    if (eventExceptions.length>0) {
        return null;
    }
    let toAdd = {...event, type: "event"};
    if (start<=startDate && end>=startDate && end<=endDate) {
        console.log("TEST");
        toAdd.start_time = startDate;
        toAdd.end_time = end;
        console.log(toAdd);
        // schedule.push(toAdd);
        return toAdd;
    } else if (start>startDate && end>=startDate && end<=endDate) {
        toAdd.start_time = start;
        toAdd.end_time = end;
        // schedule.push(toAdd);
        return toAdd;
    } else if (start>startDate && end>endDate) {
        toAdd.start_time = start;
        toAdd.end_time = endDate;
        return toAdd;
    } else {
        return null;
    }
}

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
    // console.log(req.user);
    if (req.user) {
        res.json({error: false, user: req.user});
    } else {
        res.json({error: true, message: "UNF"});
    }
})

app.post("/get-schedule",async (req,res) => {
    if (req.user) {
        try {
            console.log(req.body);
            let events = (await db.query("select * from events where user_id=$1;",[req.user])).rows;
            let schedule = [];
            let startDate = new Date(req.body.start_date);
            let endDate = new Date(req.body.end_date);
            for (let i=0;i<events.length;i++) {
                let event = events[i];
                if (event.repeat_days) {
                    let rrule = new RRule({
                        freq: RRule.DAILY,
                        interval: event.repeat_days,
                        dtstart: event.start_time
                    });
                    let startDate2 = new Date(startDate.toISOString());
                    startDate2.setHours(startDate.getHours()-25);
                    console.log(startDate2.to);
                    let eventsBetween = rrule.between(startDate2, endDate);
                    console.log(eventsBetween);
                    for (let j=0;j<eventsBetween.length;j++) {
                        let start = eventsBetween[j];
                        let end = new Date(start.toISOString());
                        end.setMilliseconds(eventsBetween[j].getMilliseconds()+
                        (event.end_time-event.start_time));
                        let toAdd = await getEventTimings(event, start, end, startDate, endDate);
                        if (toAdd) {
                            schedule.push(toAdd);
                        }
                    }
                } else {
                    if ((event.end_time>=startDate && event.start_time<=endDate) 
                        && (event.start_time>=startDate || event.end_time<=endDate)) {
                        let toAdd = await getEventTimings(event, event.start_time, event.end_time, 
                            startDate, endDate
                        );
                        if (toAdd) {
                            schedule.push(toAdd);
                        }
                    }
                }
                
            }
            let focusSessions = (await db.query("select * from focus_session where user_id=$1 and \
                end_time>=$2 and \
                start_time<=$3 and \
                (start_time>=$2 or end_time<=$3)",[req.user, startDate, endDate])).rows;
            console.log(focusSessions);
            for (let i=0;i<focusSessions.length;i++) {
                let session = {...focusSessions[i], type: "focus"};
                session.start_time = new Date(Math.max(session.start_time, startDate));
                session.end_time = new Date(Math.min(session.end_time, endDate));
                schedule.push(session);
            }
            schedule.sort((a,b) => {
                if (a.start_time>b.start_time) {
                    return 1;
                } else {
                    return -1;
                }
            });
            res.json(schedule);
        } catch (error) {
            console.log(error);
            res.json({error: true, message: "SWR"});
        }
    } else {
        res.json({error: true, message: "UNF"});
    }
    
})

app.listen(port,() => {
    console.log(`Server listening on http://localhost:${port}`)
})