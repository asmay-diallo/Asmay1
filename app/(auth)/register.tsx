
import React, { useState, useEffect } from "react";
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  Alert,
  ScrollView,
} from "react-native";
import { useAuth } from "../../hooks/useAuth";
import { authAPI } from "../../services/api";
import { storeToken, storeUserData } from "../../services/auth";
import Input from "../../components/Input";
import Button from "../../components/Button";
import { useRouter } from "expo-router";
import * as Location from "expo-location";
import { KeyboardAwareScrollView } from "react-native-keyboard-aware-scroll-view";

interface FormData {
  username: string;
  email: string;
  password: string;
  confirmPassword: string;
  interests: string;
  longitude: number;
  latitude: number;
}

interface LocationData {
  latitude: number;
  longitude: number;
  accuracy: number;
}

export default function RegisterScreen() {
  const [formData, setFormData] = useState<FormData>({
    username: "",
    email: "",
    password: "",
    confirmPassword: "",
    interests: "",
    longitude: 0,
    latitude: 0,
  });
  const [isLoading, setIsLoading] = useState(false);
  const [locationLoading, setLocationLoading] = useState(false);
  const [locationError, setLocationError] = useState<string | null>(null);
  const { login } = useAuth();
  const router = useRouter();

  // Récupérer la localisation au chargement du composant
  useEffect(() => {
    getCurrentLocation();
  }, []);

  const getCurrentLocation = async () => {
    try {
      setLocationLoading(true);
      setLocationError(null);

      // Demander la permission
      const { status } = await Location.requestForegroundPermissionsAsync();

      if (status !== "granted") {
        setLocationError("Permission de localisation refusée");
        return;
      }

      // Récupérer la position actuelle
      const location = await Location.getCurrentPositionAsync({
        accuracy: Location.Accuracy.Balanced,
      });

      const { latitude, longitude } = location.coords;

      setFormData((prev) => ({
        ...prev,
        latitude,
        longitude,
      }));

      console.log("📍 Localisation récupérée:", latitude, longitude);
    } catch (error) {
      // console.error("Erreur localisation:", error);
      setLocationError("Impossible de récupérer la localisation");
    } finally {
      setLocationLoading(false);
    }
  };
  const handleRegister = async () => {
    const {
      username,
      email,
      password,
      confirmPassword,
      interests,
      longitude,
      latitude,
    } = formData;

    // 🔍 DEBUG - Vérifiez toutes les données
    console.log("🔍 [DEBUG] Données du formulaire:", {
      username,
      email,
      password: password ? `PRÉSENT (${password.length} chars)` : "MANQUANT",
      confirmPassword: confirmPassword
        ? `PRÉSENT (${confirmPassword.length} chars)`
        : "MANQUANT",
      latitude,
      longitude,
      interests,
    });

    if (!username || !email || !password || !confirmPassword) {
      console.log("❌ [DEBUG] Champs manquants:", {
        username: !!username,
        email: !!email,
        password: !!password,
        confirmPassword: !!confirmPassword,
      });
      Alert.alert("Erreur", "Veuillez remplir tous les champs obligatoires");
      return;
    }

    if (password !== confirmPassword) {
      Alert.alert("Erreur", "Les mots de passe ne correspondent pas");
      return;
    }

    if (password.length < 6) {
      Alert.alert(
        "Erreur",
        "Le mot de passe doit contenir au moins 6 caractères"
      );
      return;
    }

    if (!latitude || !longitude || latitude === 0 || longitude === 0) {
      Alert.alert(
        "Localisation requise",
        "Veuillez autoriser la localisation pour créer votre compte.",
        [{ text: "OK", onPress: getCurrentLocation }]
      );
      return;
    }

    setIsLoading(true);
    try {
      const interestsArray = interests
        .split(",")
        .map((i) => i.trim())
        .filter((i) => i);

      // 🔍 DEBUG - Données envoyées à l'API
      const requestData = {
        username,
        email,
        password,
        interests: interestsArray,
        latitude,
        longitude,
      };

      console.log("🚀 [DEBUG] Données envoyées à authAPI.register:", {
        ...requestData,
        password: "***", // Masqué pour la sécurité
      });

      const response = await authAPI.register(requestData);

      console.log("✅ [DEBUG] Réponse du backend:", response.data);

      if (response.data.success) {
        const token = response.data.token || response.data.data?.token;
        const user = response.data.user || response.data.data?.user;

        if (token && user) {
          await storeToken(token);
          await storeUserData(user);

          login(user);
          
          // Alert.alert("Succès", "Compte créé avec succès !");
          router.navigate("/(auth)/login");
        } else {
          Alert.alert("Erreur", "Structure de réponse invalide");
        }
      } else {
        Alert.alert(
          "Erreur",
          response.data.message || "Erreur lors de la création du compte"
        );
      }
    } catch (error: any) {
      // console.error("❌ [DEBUG] Erreur complète:", error);
      // console.error("❌ [DEBUG] Erreur response:", error.response?.data);a
      Alert.alert(
        "Erreur",
        error.response.data.message ||
          error.message.error ||
          "Erreur lors de la création du compte",
        );
        console.log(error.response.data.message)
    } finally {
      setIsLoading(false);
    }
  };

  const updateFormData = (field: keyof FormData, value: string) => {
    setFormData((prev) => ({ ...prev, [field]: value }));
  };

  return (
    <KeyboardAwareScrollView
      enableOnAndroid={true}
      extraHeight={120}
      extraScrollHeight={20}
      keyboardShouldPersistTaps="handled"
      contentContainerStyle={styles.container}
      showsVerticalScrollIndicator={false}
    >
      {/* <ScrollView contentContainerStyle={styles.container}> */}
      <Text style={styles.title}>Create an account</Text>

      {/* Affichage statut localisation */}
      <View style={styles.locationSection}>
        <Text style={styles.locationTitle}>Location</Text>
        {locationLoading ? (
          <Text style={styles.locationText}>
            📡 Looking for your position...
          </Text>
        ) : locationError ? (
          <View style={styles.locationError}>
            <Text style={styles.locationErrorText}>❌ {locationError}</Text>
            <TouchableOpacity
              onPress={getCurrentLocation}
              style={styles.retryButton}
            >
              <Text style={styles.retryButtonText}>Retry</Text>
            </TouchableOpacity>
          </View>
        ) : formData.latitude !== 0 ? (
          <Text style={styles.locationSuccess}>
            ✅ Position found: {formData.latitude.toFixed(4)},{" "}
            {formData.longitude.toFixed(4)}
          </Text>
        ) : (
          <Text style={styles.locationText}>En attente de localisation...</Text>
        )}
      </View>
      <Input
        placeholder="Username*"
        value={formData.username}
        onChangeText={(text) => updateFormData("username", text)}
      />

      <Input
        placeholder="Email *"
        value={formData.email}
        onChangeText={(text) => updateFormData("email", text)}
        keyboardType="email-address"
        autoCapitalize="none"
      />

      <Input
        placeholder="Password*"
        value={formData.password}
        onChangeText={(text) => updateFormData("password", text)}
        secureTextEntry
      />

      <Input
        placeholder="Password Confirm*"
        value={formData.confirmPassword}
        onChangeText={(text) => updateFormData("confirmPassword", text)}
        secureTextEntry
      />

      <Input
        placeholder="Centres of interest ( separated by commas )"
        value={formData.interests}
        onChangeText={(text) => updateFormData("interests", text)}
        multiline
      />
      <Text style={styles.hint}>Ex: Tech, Football, Music</Text>
      <Button
        title={isLoading ? "Account creating..." : "Create my account"}
        onPress={handleRegister}
        disabled={isLoading || locationLoading || formData.latitude === 0}
        loading={isLoading}
      />

      <TouchableOpacity onPress={() => router.back()}>
        <Text style={styles.link}>You already have an account ? Sign in</Text>
      </TouchableOpacity>
      {/* </ScrollView> */}
    </KeyboardAwareScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    flexGrow: 1,
    justifyContent: "center",
    padding: 20,
    backgroundColor: "#f5f5f5",
    minHeight: "100%",
    paddingBottom: 20,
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
    color: "red",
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
  hint: {
    fontSize: 12,
    color: "#666",
    marginBottom: 20,
    marginLeft: 5,
  },
  link: {
    color: "#007bff",
    textAlign: "center",
    marginTop: 20,
  },
});
