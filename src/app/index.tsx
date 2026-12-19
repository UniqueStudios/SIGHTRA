import { useRouter } from "expo-router";
import { useEffect, useState } from "react";
import {
  ActivityIndicator,
  Image,
  Keyboard,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StatusBar,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";

import {
  getAccount,
  getSession,
  loginAccount,
  registerAccount,
} from "@/lib/storage";

type Mode = "login" | "register";

const USERNAME_PATTERN = /^[A-Za-z0-9ğüşöçıİĞÜŞÖÇ_.-]+$/;

const validate = (
  mode: Mode,
  username: string,
  password: string,
  confirm: string,
): string | null => {
  const name = username.trim();

  if (!name) return "Kullanıcı adını gir.";
  if (!password) return "Şifreni gir.";

  if (mode === "register") {
    if (name.length < 3) return "Kullanıcı adı en az 3 karakter olmalı.";
    if (!USERNAME_PATTERN.test(name)) {
      return "Kullanıcı adında sadece harf, rakam, nokta, tire ve alt çizgi kullanabilirsin.";
    }
    if (password.length < 6) return "Şifre en az 6 karakter olmalı.";
    if (password !== confirm) return "Şifreler eşleşmiyor.";
  }

  return null;
};

export default function HomeScreen() {
  const router = useRouter();

  const [mode, setMode] = useState<Mode>("login");
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [checking, setChecking] = useState(true);

  // Açık oturum varsa doğrudan dashboard'a geç.
  useEffect(() => {
    let active = true;

    const restoreSession = async () => {
      try {
        const key = await getSession();

        if (key && (await getAccount(key))) {
          if (active) {
            router.replace({
              pathname: "/dashboard",
              params: { username: key },
            });
          }
          return;
        }
      } catch {
        // Oturum okunamazsa giriş formunu göster.
      }

      if (active) setChecking(false);
    };

    restoreSession();

    return () => {
      active = false;
    };
  }, [router]);

  const switchMode = (next: Mode) => {
    setMode(next);
    setError(null);
    setConfirm("");
  };

  const handleSubmit = async () => {
    if (busy) return;
    Keyboard.dismiss();

    const problem = validate(mode, username, password, confirm);
    if (problem) {
      setError(problem);
      return;
    }

    setBusy(true);
    setError(null);

    try {
      const result =
        mode === "login"
          ? await loginAccount(username, password)
          : await registerAccount(username, password);

      if (!result.ok) {
        setError(result.error);
        return;
      }

      router.replace({
        pathname: "/dashboard",
        params: { username: result.account.username },
      });
    } catch {
      setError("İşlem tamamlanamadı. Lütfen tekrar dene.");
    } finally {
      setBusy(false);
    }
  };

  if (checking) {
    return (
      <View style={[styles.container, styles.centered]}>
        <StatusBar barStyle="light-content" />
        <ActivityIndicator color="#43A5FF" size="large" />
      </View>
    );
  }

  const isRegister = mode === "register";

  return (
    <KeyboardAvoidingView
      style={styles.container}
      behavior={Platform.OS === "ios" ? "padding" : undefined}
    >
      <StatusBar barStyle="light-content" />

      <ScrollView
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.logoContainer}>
          <Image
            source={require("@/assets/images/logo.png")}
            style={styles.logo}
          />

          <Text style={styles.brand}>SIGHTRA</Text>
          <Text style={styles.tagline}>OKÇULUK PERFORMANS SİSTEMİ</Text>
        </View>

        <View style={styles.modeSwitch}>
          <TouchableOpacity
            style={[styles.modeTab, !isRegister && styles.modeTabActive]}
            onPress={() => switchMode("login")}
          >
            <Text
              style={[styles.modeText, !isRegister && styles.modeTextActive]}
            >
              Giriş Yap
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[styles.modeTab, isRegister && styles.modeTabActive]}
            onPress={() => switchMode("register")}
          >
            <Text
              style={[styles.modeText, isRegister && styles.modeTextActive]}
            >
              Kayıt Ol
            </Text>
          </TouchableOpacity>
        </View>

        <View style={styles.heading}>
          <Text style={styles.welcome}>
            {isRegister ? "Hesap oluştur." : "Hoş geldin, okçu."}
          </Text>
          <Text style={styles.description}>
            {isRegister
              ? "Hesabın ve antrenman kayıtların bu cihazda saklanır."
              : "Devam etmek için hesabınla giriş yap."}
          </Text>
        </View>

        <View style={styles.form}>
          <Text style={styles.label}>KULLANICI ADI</Text>
          <TextInput
            style={styles.input}
            placeholder="Kullanıcı adını gir"
            placeholderTextColor="#657087"
            value={username}
            onChangeText={setUsername}
            autoCapitalize="none"
            autoCorrect={false}
            maxLength={24}
            returnKeyType="next"
          />

          <View style={styles.labelRow}>
            <Text style={styles.label}>ŞİFRE</Text>
            <TouchableOpacity onPress={() => setShowPassword((value) => !value)}>
              <Text style={styles.toggleText}>
                {showPassword ? "GİZLE" : "GÖSTER"}
              </Text>
            </TouchableOpacity>
          </View>
          <TextInput
            style={styles.input}
            placeholder="Şifreni gir"
            placeholderTextColor="#657087"
            value={password}
            onChangeText={setPassword}
            secureTextEntry={!showPassword}
            autoCapitalize="none"
            autoCorrect={false}
            maxLength={64}
            returnKeyType={isRegister ? "next" : "go"}
            onSubmitEditing={isRegister ? undefined : handleSubmit}
          />

          {isRegister && (
            <>
              <Text style={styles.label}>ŞİFRE TEKRAR</Text>
              <TextInput
                style={styles.input}
                placeholder="Şifreni tekrar gir"
                placeholderTextColor="#657087"
                value={confirm}
                onChangeText={setConfirm}
                secureTextEntry={!showPassword}
                autoCapitalize="none"
                autoCorrect={false}
                maxLength={64}
                returnKeyType="go"
                onSubmitEditing={handleSubmit}
              />
            </>
          )}

          {error && <Text style={styles.error}>{error}</Text>}

          <TouchableOpacity
            style={[styles.button, busy && styles.buttonBusy]}
            activeOpacity={0.8}
            onPress={handleSubmit}
            disabled={busy}
          >
            {busy ? (
              <ActivityIndicator color="#FFFFFF" />
            ) : (
              <Text style={styles.buttonText}>
                {isRegister ? "HESAP OLUŞTUR" : "GİRİŞ YAP"}
              </Text>
            )}
          </TouchableOpacity>
        </View>

        <Text style={styles.footerText}>ODAKLAN • GELİŞ • İLERLE</Text>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#080D18",
  },
  centered: {
    alignItems: "center",
    justifyContent: "center",
  },
  content: {
    flexGrow: 1,
    paddingHorizontal: 28,
    paddingVertical: 50,
    justifyContent: "center",
  },
  logoContainer: {
    alignItems: "center",
    marginBottom: 34,
  },
  logo: {
    width: 92,
    height: 92,
    borderRadius: 24,
    marginBottom: 16,
  },
  brand: {
    color: "#FFFFFF",
    fontSize: 28,
    fontWeight: "800",
    letterSpacing: 5,
  },
  tagline: {
    color: "#66809F",
    fontSize: 9,
    letterSpacing: 2,
    marginTop: 9,
  },
  modeSwitch: {
    flexDirection: "row",
    backgroundColor: "#101827",
    borderWidth: 1,
    borderColor: "#26354B",
    borderRadius: 12,
    padding: 4,
    marginBottom: 28,
  },
  modeTab: {
    flex: 1,
    height: 40,
    borderRadius: 9,
    alignItems: "center",
    justifyContent: "center",
  },
  modeTabActive: {
    backgroundColor: "#1976E8",
  },
  modeText: {
    color: "#8492A8",
    fontSize: 13,
    fontWeight: "700",
  },
  modeTextActive: {
    color: "#FFFFFF",
  },
  heading: {
    marginBottom: 26,
  },
  welcome: {
    color: "#FFFFFF",
    fontSize: 28,
    fontWeight: "700",
    marginBottom: 10,
  },
  description: {
    color: "#8492A8",
    fontSize: 13,
    lineHeight: 19,
  },
  form: {
    gap: 12,
  },
  label: {
    color: "#8EA6C5",
    fontSize: 10,
    fontWeight: "700",
    letterSpacing: 1.5,
  },
  labelRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  toggleText: {
    color: "#43A5FF",
    fontSize: 10,
    fontWeight: "800",
    letterSpacing: 1,
  },
  input: {
    height: 56,
    borderWidth: 1,
    borderColor: "#26354B",
    borderRadius: 12,
    backgroundColor: "#101827",
    paddingHorizontal: 17,
    color: "#FFFFFF",
    fontSize: 14,
  },
  error: {
    color: "#EF476F",
    fontSize: 12,
    lineHeight: 18,
  },
  button: {
    height: 58,
    backgroundColor: "#1976E8",
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
    marginTop: 10,
  },
  buttonBusy: {
    opacity: 0.7,
  },
  buttonText: {
    color: "#FFFFFF",
    fontSize: 13,
    fontWeight: "800",
    letterSpacing: 2,
  },
  footerText: {
    color: "#52647D",
    fontSize: 9,
    letterSpacing: 2,
    textAlign: "center",
    marginTop: 40,
  },
});
