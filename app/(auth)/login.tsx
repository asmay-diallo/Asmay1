
import React, { useState, useEffect } from "react";
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  Alert,
  ScrollView,
} from "react-native";
import { KeyboardAwareScrollView } from "react-native-keyboard-aware-scroll-view";

import { useAuth } from "../../hooks/useAuth";
import { authAPI, saveUserData } from "../../services/api";
import { storeToken, storeUserData } from "../../services/auth";
import Input from "../../components/Input";
import Button from "../../components/Button";
import { useRouter } from "expo-router";
import * as Location from "expo-location";

export default function LoginScreen() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [locationLoading, setLocationLoading] = useState(false);
  const [location, setLocation] = useState<{
    latitude: number;
    longitude: number;
  }>();
  const [error, setError] = useState("");
  const { login } = useAuth();
  const router = useRouter();

  // Récupérer la localisation au chargement
  useEffect(() => {
    getCurrentLocation();
  }, []);

  const getCurrentLocation = async () => {
    try {
      setLocationLoading(true);

      const { status } = await Location.requestForegroundPermissionsAsync();

      if (status !== "granted") {
        console.log("📍 Permission de localisation refusée");
        return;
      }

      const position = await Location.getCurrentPositionAsync({
        accuracy: Location.Accuracy.Balanced,
      });

      const newLocation = {
        latitude: position.coords.latitude,
        longitude: position.coords.longitude,
      };

      setLocation(newLocation);
      console.log("📍 Localisation récupérée pour login:", newLocation);
    } catch (error) {
      console.log("⚠️ Erreur localisation login:", error);
    } finally {
      setLocationLoading(false);
    }
  };

  //   const handleLogin = async () => {
  //     if (!email || !password) {
  //       // setError("Veuillez remplir tous les champs");
  //       Alert.alert("Error", "Veuillez remplir tous les champs");
  //       return;
  //     }
  //
  //     try {
  //       setIsLoading(true);
  //       setError("");
  //
  //       console.log("🔐 Tentative de login avec:", {
  //         email,
  //         password: "***",
  //         latitude: location?.latitude,
  //         longitude: location?.longitude,
  //       });
  //
  //       // Utiliser la fonction login du hook useAuth avec la localisation
  //       const success = await login(email, password, location);
  //
  //       if (success) {
  //         Alert.alert("Succès", "Connexion réussie !");
  //         router.replace("/(main)/radar");
  //       } else {
  //         setError("Email ou mot de passe incorrect");
  //         Alert.alert("Error", "Email or Password incorrect");
  //       }
  //     } catch (error: any) {
  //       console.error("❌ Erreur login:", error);
  //       Alert.alert("Error", "Server error ");
  //       // setError(error.message || "Erreur de connexion");
  //     } finally {
  //       setIsLoading(false);
  //     }
  //   };

  const handleLogin = async () => {
    if (!email || !password) {
      Alert.alert("Erreur", "Veuillez remplir tous les champs");
      return;
    }

    try {
      setIsLoading(true);
      setError("");

      console.log("🔐 Tentative de login avec:", {
        email,
        password: "***",
        latitude: location?.latitude,
        longitude: location?.longitude,
      });

      // 🔥 CORRECTION : Utiliser directement authAPI.login
      const response = await authAPI.login({
        email,
        password,
        latitude: location?.latitude,
        longitude: location?.longitude,
      });

      console.log("✅ Réponse login:", response.data);

      if (response.data.success && response.data.token) {
        // 🔥 SAUVEGARDER les données utilisateur
        await saveUserData(response.data.user, response.data.token);

        // Alert.alert("Succès", "Connexion réussie !");
        router.replace("/(main)/radar");
      } else {
        throw new Error(response.data.message || "Échec de la connexion");
      }
    } catch (error: any) {
      // console.error("❌ Erreur login:", error);

      // 🔥 MEILLEUR MESSAGE D'ERREUR
      const errorMessage =
        error.response?.data?.message ||
        error.message ||
        "Erreur de connexion au serveur";

      Alert.alert("Erreur", errorMessage);
      // setError(errorMessage);
    } finally {
      setIsLoading(false);
    }
  };
  return (
    <KeyboardAwareScrollView
      enableOnAndroid={true}
      extraHeight={120}
      extraScrollHeight={0}
      keyboardShouldPersistTaps="handled"
      contentContainerStyle={styles.container}
      showsVerticalScrollIndicator={false}
    >
      {/* <ScrollView contentContainerStyle={styles.container}> */}
      <Text style={styles.title}>Connexion</Text>

      {/* Affichage statut localisation */}
      <View style={styles.locationSection}>
        <Text style={styles.locationTitle}>Location</Text>
        {locationLoading ? (
          <Text style={styles.locationText}>
            📡 Looking for your position...
          </Text>
        ) : location ? (
          <Text style={styles.locationSuccess}>
            ✅ Position: {location.latitude.toFixed(4)},{" "}
            {location.longitude.toFixed(4)}
          </Text>
        ) : (
          <View style={styles.locationError}>
            <Text style={styles.locationErrorText}>
              📍 Localisation non disponible
            </Text>
            <TouchableOpacity
              onPress={getCurrentLocation}
              style={styles.retryButton}
            >
              <Text style={styles.retryButtonText}>Activate</Text>
            </TouchableOpacity>
          </View>
        )}
      </View>

      {error ? (
        <View style={styles.errorContainer}>
          <Text style={styles.errorText}>{error}</Text>
        </View>
      ) : null}

      <Input
        placeholder="Email*"
        value={email}
        onChangeText={(text) => {
          setEmail(text);
          setError("");
        }}
        keyboardType="email-address"
        autoCapitalize="none"
      />

      <Input
        placeholder="Password*"
        value={password}
        onChangeText={(text) => {
          setPassword(text);
          setError("");
        }}
        secureTextEntry
      />

      <Button
        title={isLoading ? "Connexion..." : "Sign in"}
        onPress={handleLogin}
        disabled={isLoading}
        loading={isLoading}
      />

      <TouchableOpacity onPress={() => router.push("/(auth)/register")}>
        <Text style={styles.link}>Don't have an account ? Sign up</Text>
      </TouchableOpacity>
    </KeyboardAwareScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    flexGrow: 1,
    justifyContent: "center",
    padding: 20,
    backgroundColor: "#f5f5f5",
    // minHeight: "100%",
  },
  title: {
    fontSize: 28,
    fontWeight: "bold",
    textAlign: "center",
    marginBottom: 20,
    color: "#333",
  },
  locationSection: {
    backgroundColor: "#fff",
    padding: 15,
    borderRadius: 8,
    marginBottom: 20,
    borderWidth: 1,
    borderColor: "#ddd",
  },
  locationTitle: {
    fontSize: 16,
    fontWeight: "bold",
    marginBottom: 8,
    color: "#333",
  },
  locationText: {
    fontSize: 14,
    color: "#666",
  },
  locationSuccess: {
    fontSize: 14,
    color: "green",
    fontWeight: "500",
  },
  locationError: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  locationErrorText: {
    fontSize: 14,
    color: "#666",
    flex: 1,
  },
  retryButton: {
    backgroundColor: "#007bff",
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 4,
    marginLeft: 10,
  },
  retryButtonText: {
    color: "#fff",
    fontSize: 12,
    fontWeight: "bold",
  },
  errorContainer: {
    backgroundColor: "#ffebee",
    padding: 12,
    borderRadius: 8,
    marginBottom: 15,
    borderWidth: 1,
    borderColor: "#f44336",
  },
  errorText: {
    color: "#d32f2f",
    textAlign: "center",
    fontSize: 14,
  },
  link: {
    color: "#007bff",
    textAlign: "center",
    marginTop: 20,
  },
});
