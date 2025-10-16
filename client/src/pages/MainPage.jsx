import React, {useEffect, useState} from "react";
import Login from "../components/Login"
import axios from "axios";
axios.defaults.withCredentials = true;

function MainPage() {
    let [user, setUser] = useState(undefined);
    let [schedule, setSchedule] = useState(undefined);
    useEffect(() => {
        async function getUser() {
            let u = (await axios.get('http://localhost:3000/get-user')).data;
            console.log(u);
            if (!u.error) {
                setUser(u.user);
            } else {
                setUser(null);
            }
        }
        async function getSchedule() {
            let startDate = new Date();
            startDate.setHours(0,0,0,0);
            let endDate = new Date(startDate.toISOString());
            endDate.setHours(24,0,0,0);
            let body = {start_date: startDate, end_date: endDate};
            let schedule = (await axios.post('http://localhost:3000/get-schedule',body, {
                headers: {
                    'Content-Type': 'application/x-www-form-urlencoded'
                }
            })).data;
            console.log(schedule);
            for (let i=0;i<schedule.length;i++) {
                console.log(new Date(schedule[i].start_time)+" "+new Date(schedule[i].end_time));
            }
            setSchedule(schedule);
        }
        getUser();
        getSchedule();
    },[]);
    if (user === null) {
        return (
            <div>
                <Login />
            </div>
        );
    } else if (user === undefined) {
        return (
            <div>
                <h1>Loading ...</h1>
            </div>
        );
    } else {
        return (
            <h1>Hello {user}</h1>
        );
    }
}

export default MainPage;