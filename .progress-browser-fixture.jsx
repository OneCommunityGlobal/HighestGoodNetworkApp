import React from 'react';
import { createRoot } from 'react-dom/client';
import { Provider } from 'react-redux';
import { applyMiddleware, combineReducers, createStore } from 'redux';
import thunk from 'redux-thunk';
import { BrowserRouter, Route } from 'react-router-dom';
import { Chart } from 'chart.js';
import 'bootstrap/dist/css/bootstrap.min.css';
import authReducer from './src/reducers/authReducer';
import themeReducer from './src/reducers/themeReducer';
import EPLogin from './src/components/EductionPortal/Login/EPLogin';
import EPProtectedRoute from './src/components/common/EPDashboard/EPProtectedRoute/EPProtectedRoute';
import ReportsView from './src/components/EductionPortal/EducatorReports/ReportsView';

const reducer = combineReducers({
  auth: authReducer,
  theme: themeReducer,
  role: (state = { roles: [] }) => state,
});
const store = createStore(
  reducer,
  { auth: { isAuthenticated: true, user: { firstName: 'Fixture', role: 'Educator' } } },
  applyMiddleware(thunk),
);
window.fixtureStore = store;
window.fixtureChart = Chart;
createRoot(document.getElementById('root')).render(
  <Provider store={store}>
    <BrowserRouter>
      <Route path="/.progress-browser-fixture.html" render={() => <EPLogin />} />
      <Route path="/educationportal/login" component={EPLogin} />
      <EPProtectedRoute path="/educationportal/reports" component={ReportsView} />
      <EPProtectedRoute exact path="/educationportal" component={ReportsView} />
    </BrowserRouter>
  </Provider>,
);
