import React from 'react';
import { Navigate, useLocation } from 'react-router-dom';

export const Lobby: React.FC = () => {
    const location = useLocation();
    return <Navigate to="/" replace state={location.state} />;
};
