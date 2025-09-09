import React, { createContext, useState, useContext, useEffect } from 'react';
import axios from 'axios';

const AuthContext = createContext();

export function useAuth() {
  return useContext(AuthContext);
}

export function AuthProvider({ children }) {
  const [currentUser, setCurrentUser] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    // Vérifier si l'utilisateur est déjà connecté
    const checkAuthStatus = async () => {
      try {
        const response = await axios.get('/api/auth/me');
        setCurrentUser(response.data.user);
      } catch (err) {
        // L'utilisateur n'est pas connecté ou le token est expiré
        setCurrentUser(null);
      } finally {
        setLoading(false);
      }
    };

    checkAuthStatus();
  }, []);

  // Fonction de connexion
  const login = async (email, password) => {
    try {
      setError(null);
      const response = await axios.post('/api/auth/login', { email, password });
      setCurrentUser(response.data.user);
      return { success: true };
    } catch (err) {
      setError(err.response?.data?.message || 'Erreur de connexion');
      return { 
        success: false, 
        message: err.response?.data?.message || 'Identifiants incorrects'
      };
    }
  };

  // Fonction de déconnexion
  const logout = async () => {
    try {
      await axios.post('/api/auth/logout');
      setCurrentUser(null);
      return { success: true };
    } catch (err) {
      console.error('Erreur lors de la déconnexion:', err);
      return { success: false, message: 'Erreur lors de la déconnexion' };
    }
  };

  // Fonction d'inscription
  const register = async (userData) => {
    try {
      setError(null);
      const response = await axios.post('/api/auth/register', userData);
      setCurrentUser(response.data.user);
      return { success: true };
    } catch (err) {
      setError(err.response?.data?.message || 'Erreur d\'inscription');
      return { 
        success: false, 
        message: err.response?.data?.message || 'Erreur lors de l\'inscription'
      };
    }
  };

  // Fonction de mise à jour du profil
  const updateProfile = async (userData) => {
    try {
      setError(null);
      const response = await axios.put('/api/users/profile', userData);
      setCurrentUser(response.data.user);
      return { success: true, message: 'Profil mis à jour avec succès' };
    } catch (err) {
      setError(err.response?.data?.message || 'Erreur de mise à jour du profil');
      return { 
        success: false, 
        message: err.response?.data?.message || 'Erreur lors de la mise à jour du profil'
      };
    }
  };

  // Fonction de changement de mot de passe
  const changePassword = async (currentPassword, newPassword) => {
    try {
      setError(null);
      await axios.put('/api/auth/change-password', { currentPassword, newPassword });
      return { success: true, message: 'Mot de passe modifié avec succès' };
    } catch (err) {
      setError(err.response?.data?.message || 'Erreur de changement de mot de passe');
      return { 
        success: false, 
        message: err.response?.data?.message || 'Erreur lors du changement de mot de passe'
      };
    }
  };

  // Fonction de réinitialisation de mot de passe
  const resetPassword = async (email) => {
    try {
      setError(null);
      await axios.post('/api/auth/reset-password', { email });
      return { success: true, message: 'Instructions envoyées par email' };
    } catch (err) {
      setError(err.response?.data?.message || 'Erreur de réinitialisation');
      return { 
        success: false, 
        message: err.response?.data?.message || 'Erreur lors de la demande de réinitialisation'
      };
    }
  };

  const value = {
    currentUser,
    loading,
    error,
    login,
    logout,
    register,
    updateProfile,
    changePassword,
    resetPassword
  };

  return (
    <AuthContext.Provider value={value}>
      {!loading && children}
    </AuthContext.Provider>
  );
}