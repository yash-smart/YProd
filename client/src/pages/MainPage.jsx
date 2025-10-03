import React, {useEffect, useState} from "react";
import Login from "../components/Login"
import axios from "axios";
axios.defaults.withCredentials = true;

function MainPage() {
    let [user, setUser] = useState(undefined);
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
        getUser();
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