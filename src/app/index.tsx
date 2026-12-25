import { useRouter } from "expo-router";
import { useEffect, useMemo, useState } from "react";
import { Image, Keyboard, KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, TextInput, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { Icon } from "@/components/icons";
import { TargetLoader, TargetMark } from "@/components/target-art";
import { Button, Txt } from "@/components/ui";
import { getAccount, getSession, loginAccount, registerAccount } from "@/lib/storage";
import { fonts, space } from "@/theme/palette";
import type { Palette } from "@/theme/palette";
import { useTheme } from "@/theme/theme";

type Mode = "login" | "register";

const USERNAME_PATTERN = /^[A-Za-z0-9ğüşöçıİĞÜŞÖÇ_.-]+$/;

const validate = (mode: Mode, username: string, password: string, confirm: string): string | null => {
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

export default function LoginScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { c } = useTheme();
  const s = useMemo(() => makeStyles(c), [c]);

  const [mode, setMode] = useState<Mode>("login");
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [focused, setFocused] = useState<string | null>(null);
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
          if (active) router.replace({ pathname: "/dashboard", params: { username: key } });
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
        mode === "login" ? await loginAccount(username, password) : await registerAccount(username, password);

      if (!result.ok) {
        setError(result.error);
        return;
      }

      router.replace({ pathname: "/dashboard", params: { username: result.account.username } });
    } catch {
      setError("İşlem tamamlanamadı. Lütfen tekrar dene.");
    } finally {
      setBusy(false);
    }
  };

  if (checking) {
    return (
      <View style={[s.screen, s.centered]}>
        <TargetLoader />
      </View>
    );
  }

  const isRegister = mode === "register";

  const field = (id: string) => [s.input, focused === id && s.inputFocused];

  return (
    <KeyboardAvoidingView style={s.screen} behavior={Platform.OS === "ios" ? "padding" : undefined}>
      <View style={s.art} pointerEvents="none">
        <TargetMark size={430} rings={7} color={c.ring} strokeWidth={1} ticks dot />
      </View>

      <ScrollView
        contentContainerStyle={[s.content, { paddingTop: insets.top + space.xxl, paddingBottom: insets.bottom + space.xl }]}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        <View style={s.brandRow}>
          <Image source={require("@/assets/images/logo.png")} style={s.logo} />
          <View>
            <Txt v="title" style={s.wordmark}>SIGHTRA</Txt>
            <Txt v="mono" style={s.tagline}>HASSASİYET · PERFORMANS · DİSİPLİN</Txt>
          </View>
        </View>

        <Txt v="display" style={s.headline}>
          {isRegister ? "Hesabını\noluştur." : "Hoş geldin,\nokçu."}
        </Txt>
        <Txt v="caption" style={s.subline}>
          {isRegister
            ? "Hesabın ve antrenman kayıtların bu cihazda saklanır."
            : "Devam etmek için hesabınla giriş yap."}
        </Txt>

        <View style={s.tabs}>
          {(["login", "register"] as Mode[]).map((item) => {
            const active = mode === item;

            return (
              <Pressable key={item} onPress={() => switchMode(item)} style={[s.tab, active && s.tabActive]}>
                <Txt v="heading" color={active ? c.text : c.textMuted} style={{ fontSize: 14 }}>
                  {item === "login" ? "Giriş yap" : "Kayıt ol"}
                </Txt>
              </Pressable>
            );
          })}
        </View>

        <View style={s.form}>
          <View>
            <Txt v="label">Kullanıcı adı</Txt>
            <TextInput
              style={field("username")}
              value={username}
              onChangeText={setUsername}
              onFocus={() => setFocused("username")}
              onBlur={() => setFocused(null)}
              autoCapitalize="none"
              autoCorrect={false}
              maxLength={24}
              returnKeyType="next"
              placeholder="kullanici.adi"
              placeholderTextColor={c.textMuted}
            />
          </View>

          <View>
            <View style={s.labelRow}>
              <Txt v="label">Şifre</Txt>
              <Pressable onPress={() => setShowPassword((value) => !value)} hitSlop={10}>
                <Txt v="label" color={c.blue}>{showPassword ? "Gizle" : "Göster"}</Txt>
              </Pressable>
            </View>
            <TextInput
              style={field("password")}
              value={password}
              onChangeText={setPassword}
              onFocus={() => setFocused("password")}
              onBlur={() => setFocused(null)}
              secureTextEntry={!showPassword}
              autoCapitalize="none"
              autoCorrect={false}
              maxLength={64}
              returnKeyType={isRegister ? "next" : "go"}
              onSubmitEditing={isRegister ? undefined : handleSubmit}
              placeholder="••••••"
              placeholderTextColor={c.textMuted}
            />
          </View>

          {isRegister && (
            <View>
              <Txt v="label">Şifre tekrar</Txt>
              <TextInput
                style={field("confirm")}
                value={confirm}
                onChangeText={setConfirm}
                onFocus={() => setFocused("confirm")}
                onBlur={() => setFocused(null)}
                secureTextEntry={!showPassword}
                autoCapitalize="none"
                autoCorrect={false}
                maxLength={64}
                returnKeyType="go"
                onSubmitEditing={handleSubmit}
                placeholder="••••••"
                placeholderTextColor={c.textMuted}
              />
            </View>
          )}

          {error && (
            <View style={s.error}>
              <Icon name="close" size={14} color={c.red} strokeWidth={2.2} />
              <Txt v="caption" color={c.red} style={{ flex: 1 }}>{error}</Txt>
            </View>
          )}

          <Button
            label={busy ? "Bekleyin" : isRegister ? "Hesap oluştur" : "Giriş yap"}
            icon="arrow"
            disabled={busy}
            onPress={handleSubmit}
            style={s.submit}
          />
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const makeStyles = (c: Palette) =>
  StyleSheet.create({
    screen: { flex: 1, backgroundColor: c.bg },
    centered: { alignItems: "center", justifyContent: "center" },
    art: { position: "absolute", top: -150, right: -170 },
    content: { flexGrow: 1, paddingHorizontal: space.xl },
    brandRow: { flexDirection: "row", alignItems: "center", gap: space.md, marginBottom: 56 },
    logo: { width: 46, height: 46, borderRadius: 10 },
    wordmark: { fontFamily: fonts.ui.extra, fontSize: 22, lineHeight: 26, letterSpacing: 1.2 },
    tagline: { fontSize: 9, marginTop: 2 },
    headline: { fontSize: 38, lineHeight: 42 },
    subline: { marginTop: space.sm },
    tabs: { flexDirection: "row", gap: space.xl, marginTop: space.xxl, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: c.border },
    tab: { paddingBottom: space.md, marginBottom: -1, borderBottomWidth: 2, borderBottomColor: "transparent" },
    tabActive: { borderBottomColor: c.blue },
    form: { marginTop: space.xl, gap: space.xl },
    labelRow: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
    input: {
      height: 50,
      borderBottomWidth: 2,
      borderBottomColor: c.border,
      color: c.text,
      fontFamily: fonts.tech.regular,
      fontSize: 16,
    },
    inputFocused: { borderBottomColor: c.blue },
    error: { flexDirection: "row", gap: space.sm, alignItems: "flex-start" },
    submit: { marginTop: space.sm },
  });
