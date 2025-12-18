import React, { useState, useEffect } from "react";
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  Alert,
  Switch,
  Image,
} from "react-native";
import * as ImagePicker from "expo-image-picker";
import { useAuth } from "@/hooks/useAuth";
import { getUserData } from "../../services/auth";
import Button from "../../components/Button";
import Input from "../../components/Input";
import { User } from "../../types";
import { useRouter } from "expo-router";
import { uploadAPI } from "../../services/upload";

interface PrivacySettings {
  isVisible: boolean;
  showCommonInterestsOnly: boolean;
}

interface EditedData {
  username: string;
  interests: string;
  bio: string;
  profilePicture: string;
  privacySettings: PrivacySettings;
}

export default function ProfileScreen() {
  const [userData, setUserData] = useState<User | null>(null);
  const [isEditing, setIsEditing] = useState(false);
  const [editedData, setEditedData] = useState<EditedData>({
    username: "",
    interests: "",
    bio: "",
    profilePicture: "",
    privacySettings: {
      isVisible: true,
      showCommonInterestsOnly: true,
    },
  });
  const [isUploading, setIsUploading] = useState(false);
  const { logout, updateUser, user: authUser } = useAuth(); // Ajoutez authUser depuis useAuth
  const router = useRouter();

  useEffect(() => {
    loadUserData();
  }, []);

  // Mettez à jour userData quand authUser change
  useEffect(() => {
    if (authUser) {
      setUserData(authUser);
      setEditedData({
        username: authUser.username,
        interests: authUser.interests?.join(", ") || "",
        bio: authUser.bio || "",
        profilePicture: authUser.profilePicture || "",
        privacySettings: authUser.privacySettings || {
          isVisible: true,
          showCommonInterestsOnly: true,
        },
      });
    }
  }, [authUser]);

  const loadUserData = async () => {
    const data = await getUserData();
    if (data && data.user) {
      setUserData(data.user);
      setEditedData({
        username: data.user.username,
        interests: data.user.interests?.join(", ") || "",
        bio: data.user.bio || "",
        profilePicture: data.user.profilePicture || "",
        privacySettings: data.user.privacySettings || {
          isVisible: true,
          showCommonInterestsOnly: true,
        },
      });
    }
  };

  const pickImage = async () => {
    try {
      const { status } =
        await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (status !== "granted") {
        Alert.alert(
          "Permission requise",
          "Nous avons besoin de votre permission pour accéder à vos photos"
        );
        return;
      }

      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ImagePicker.MediaTypeOptions.Images,
        allowsEditing: true,
        aspect: [1, 1],
        quality: 0.8,
      });

      if (!result.canceled) {
        await uploadImage(result.assets[0].uri);
      }
    } catch (error) {
      // console.error("Error picking image:", error);
      Alert.alert("Erreur", "Veuillez réessayer !");
    }
  };

  const takePhoto = async () => {
    try {
      const { status } = await ImagePicker.requestCameraPermissionsAsync();
      if (status !== "granted") {
        Alert.alert(
          "Permission requise",
          "Nous avons besoin de votre permission pour utiliser la caméra"
        );
        return;
      }

      const result = await ImagePicker.launchCameraAsync({
        allowsEditing: true,
        aspect: [1, 1],
        quality: 0.8,
      });

      if (!result.canceled) {
        await uploadImage(result.assets[0].uri);
      }
    } catch (error) {
      // console.error("Error taking photo:", error);
      Alert.alert("Erreur", "Veuillez réessayer !");
    }
  };

  const handleSave = async () => {
    try {
      const interestsArray = editedData.interests
        .split(",")
        .map((i) => i.trim())
        .filter((i) => i);

      const updatedData = {
        username: editedData.username,
        interests: interestsArray,
        bio: editedData.bio,
        profilePicture: editedData.profilePicture,
        privacySettings: editedData.privacySettings,
      };

      // Utilisez updateUser qui appelle l'API et met à jour le contexte global
      await updateUser(updatedData);

      // Pas besoin de sauvegarder manuellement - updateUser s'en occupe
      // Le useEffect se chargera de mettre à jour userData via authUser

      setIsEditing(false);
      // Alert.alert("Succès", "Profil mis à jour avec succès");
    } catch (error: any) {
      // console.error("Error saving profile:", error);
      let errorMessage = "Impossible de sauvegarder le profil";

      if (error.response?.status === 401) {
        errorMessage = "Session expirée. Veuillez vous reconnecter.";
        router.replace("/login");
      } else if (error.message) {
        errorMessage = error.message;
      }

      Alert.alert("Erreur", errorMessage);
    }
  };

  const uploadImage = async (uri: string) => {
    try {
      setIsUploading(true);

      const response = await uploadAPI.uploadProfilePicture(uri);

      if (response.success) {
        const updatedData = {
          profilePicture: response.data.fullUrl,
        };

        // Utilisez updateUser pour synchroniser avec le serveur
        await updateUser(updatedData);

        // Pas besoin de sauvegarder manuellement - updateUser s'en occupe

        // Alert.alert("Succès", "Photo de profil mise à jour");
      }
    } catch (error: any) {
      // console.error("Error uploading image:", error);
      let errorMessage = "Impossible de télécharger l'image";

      if (error.response?.status === 401) {
        errorMessage = "Session expirée. Veuillez vous reconnecter.";
        router.replace("/login");
      }

      Alert.alert("Erreur", errorMessage);
    } finally {
      setIsUploading(false);
    }
  };
  const handlePrivacySettingChange = (
    setting: keyof PrivacySettings,
    value: boolean
  ) => {
    setEditedData((prev) => ({
      ...prev,
      privacySettings: {
        ...prev.privacySettings,
        [setting]: value,
      },
    }));
    // console.log(`🔧 Privacy setting ${setting} changé à:`, value);
  };
  const removeProfilePicture = async () => {
    try {
      const updatedData = {
        profilePicture: "",
      };

      // Utilisez updateUser pour synchroniser avec le serveur
      await updateUser(updatedData);

      // Pas besoin de sauvegarder manuellement - updateUser s'en occupe

      // Alert.alert("Succès", "Photo de profil supprimée");
    } catch (error: any) {
      // console.error("Error removing profile picture:", error);
      let errorMessage = "Impossible de supprimer la photo";

      if (error.response?.status === 401) {
        errorMessage = "Session expirée. Veuillez vous reconnecter.";
        router.navigate("/login");
      }

      Alert.alert("Erreur", errorMessage);
    }
  };

  const handleLogout = () => {
    Alert.alert("Déconnexion", "Êtes-vous sûr de vouloir vous déconnecter ?", [
      { text: "Annuler", style: "cancel" },
      {
        text: "Déconnecter",
        onPress: async () => {
          await logout;
          router.navigate("/login");
        },
      },
    ]);
  };

  if (!userData) {
    return (
      <View style={styles.centerContainer}>
        <Text>Chargement de profil...</Text>
      </View>
    );
  }

  return (
    <ScrollView style={styles.container}>
      <Text style={styles.title}>Mon Profil</Text>

      {/* Section Photo de profil */}
      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Photo de profil</Text>

        <View style={styles.profilePictureContainer}>
          {userData.profilePicture ? (
            <View>
              <Image
                source={{ uri: userData.profilePicture }}
                style={styles.profileImage}
              />
              <Text style={styles.nameText}>{userData.username}</Text>
            </View>
          ) : (
            <View style={styles.profilePlaceholder}>
              <Text style={styles.profilePlaceholderText}>
                {userData.username?.charAt(0).toUpperCase() || "U"}
              </Text>
            </View>
          )}

          <View style={styles.profilePictureActions}>
            <Button
              title="🖼️"
              onPress={pickImage}
              variant="secondary"
              loading={isUploading}
              style={styles.smallButton}
            />
            <Button
              title="📷"
              onPress={takePhoto}
              variant="secondary"
              loading={isUploading}
              style={styles.smallButton}
            />
            {userData.profilePicture && (
              <Button
                title="🗑️"
                onPress={removeProfilePicture}
                variant="danger"
                style={styles.smallButton}
              />
            )}
          </View>
        </View>
      </View>

      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Informations personnelles</Text>

        <View style={styles.field}>
          <Text style={styles.label}>Nom d'utilisateur</Text>
          {isEditing ? (
            <Input
              value={editedData.username}
              onChangeText={(text) =>
                setEditedData((prev) => ({ ...prev, username: text }))
              }
              placeholder="Votre nom d'utilisateur"
            />
          ) : (
            <Text style={styles.value}>{userData.username}</Text>
          )}
        </View>

        <View style={styles.field}>
          <Text style={styles.label}>Email</Text>
          <Text style={styles.value}>{userData.email}</Text>
        </View>

        <View style={styles.field}>
          <Text style={styles.label}>Bio</Text>
          {isEditing ? (
            <Input
              value={editedData.bio}
              onChangeText={(text) =>
                setEditedData((prev) => ({ ...prev, bio: text }))
              }
              placeholder="Décrivez-vous en quelques mots..."
              multiline
              numberOfLines={3}
            />
          ) : (
            <Text style={styles.value}>{userData.bio || "Aucune bio"}</Text>
          )}
        </View>

        <View style={styles.field}>
          <Text style={styles.label}>Centres d'intérêt</Text>
          {isEditing ? (
            <Input
              value={editedData.interests}
              onChangeText={(text) =>
                setEditedData((prev) => ({ ...prev, interests: text }))
              }
              placeholder="Séparés par des virgules (ex: #Tech, #Voyage)"
              multiline
            />
          ) : (
            <Text style={styles.value}>
              {userData.interests?.join(", ") || "Aucun centre d'intérêt"}
            </Text>
          )}
        </View>
      </View>

      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Paramètres de confidentialité</Text>

        <View style={styles.switchField}>
          <Text style={styles.switchLabel}>Profil visible</Text>
          <Switch
            value={editedData.privacySettings.isVisible}
            onValueChange={(value) =>
              handlePrivacySettingChange("isVisible", value)
            }
            disabled={!isEditing}
          />
        </View>

        <View style={styles.switchField}>
          <Text style={styles.switchLabel}>
            Afficher seulement les intérêts communs
          </Text>
          <Switch
            value={editedData.privacySettings.showCommonInterestsOnly}
            onValueChange={(value) =>
              handlePrivacySettingChange("showCommonInterestsOnly", value)
            }
            disabled={!isEditing}
          />
        </View>
      </View>

      <View style={styles.actions}>
        {isEditing ? (
          <>
            <Button
              title="Sauvegarder"
              onPress={handleSave}
              style={styles.saveButton}
            />
            <Button
              title="Annuler"
              onPress={() => {
                setEditedData({
                  username: userData.username,
                  interests: userData.interests?.join(", ") || "",
                  bio: userData.bio || "",
                  profilePicture: userData.profilePicture || "",
                  privacySettings: userData.privacySettings || {
                    isVisible: true,
                    showCommonInterestsOnly: true,
                  },
                });
                setIsEditing(false);
              }}
              variant="secondary"
              style={styles.cancelButton}
            />
          </>
        ) : (
          <Button
            title="Modifier le profil"
            onPress={() => setIsEditing(true)}
            style={styles.editButton}
          />
        )}

        <Button
          title="Déconnexion"
          onPress={handleLogout}
          variant="danger"
          style={styles.logoutButton}
        />
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#f5f5f5",
    padding: 20,
  },
  centerContainer: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
  },
  title: {
    fontSize: 24,
    fontWeight: "bold",
    textAlign: "center",
    marginBottom: 30,
    color: "#333",
  },
  nameText: {
    height: 50,
    textAlign: "center",
    fontWeight: "bold",
    fontSize: 30,
    marginBottom: 20,
    color: "#090909ff",
  },
  section: {
    backgroundColor: "#c8cbcdff",
    padding: 20,
    color: "white",
    borderRadius: 10,
    marginBottom: 20,
    shadowColor: "#000",
    shadowOffset: { width: 1, height: 4 },
    shadowOpacity: 0.1,
    shadowRadius: 2,
    elevation: 8,
    textAlign: "center",
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: "bold",
    marginBottom: 15,
    color: "#333",
    textAlign: "center",
  },
  profilePictureContainer: {
    alignItems: "center",
    marginBottom: 15,
  },
  profileImage: {
    width: 140,
    height: 140,
    borderRadius: 80,
    marginBottom: 15,
  },
  profilePlaceholder: {
    width: 120,
    height: 120,
    borderRadius: 60,
    backgroundColor: "#007bff",
    justifyContent: "center",
    alignItems: "center",
    marginBottom: 15,
  },
  profilePlaceholderText: {
    color: "#fff",
    fontSize: 40,
    fontWeight: "bold",
  },
  profilePictureActions: {
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "center",
    gap: 10,
  },
  smallButton: {
    paddingHorizontal: 11,
    paddingVertical: 8,
    minHeight: 40,
    fontSize: 40,
    // backgroundColor:"#fff"
  },
  field: {
    marginBottom: 15,
  },
  label: {
    fontSize: 14,
    fontWeight: "bold",
    color: "#666",
    marginBottom: 5,
  },
  value: {
    fontSize: 16,
    color: "#333",
  },
  switchField: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 15,
  },
  switchLabel: {
    fontSize: 16,
    flex: 1,
    marginRight: 10,
  },
  actions: {
    marginTop: 20,
    gap: 8,
    marginBottom: 40,
  },
  editButton: {
    backgroundColor: "#007bff",
  },
  saveButton: {
    backgroundColor: "#28a745",
  },
  cancelButton: {
    backgroundColor: "#6c757d",
  },
  logoutButton: {
    backgroundColor: "#dc3545",
  },
});
