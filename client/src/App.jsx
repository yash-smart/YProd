import React from "react";
import MainPage from "./pages/MainPage";
import {Routes, Route, Navigate} from "react-router-dom";

function App() {
	return (
		<Routes>
			<Route
			exact
			path="/"
			element={<MainPage />}
			/>
      	</Routes>
	);
}

export default App;