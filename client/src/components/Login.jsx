import React from "react";

function Login() {
    function login() {
        window.open('http://localhost:3000/auth/google/callback','_self');
    }
    return (
        <button onClick={login}>Sign in with google</button>
    );
}

export default Login;