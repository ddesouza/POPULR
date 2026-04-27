import { useState } from "react";
import { Redirect } from "expo-router";
import {
  ActivityIndicator,
  Pressable,
  SafeAreaView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { useAuth } from "../lib/auth";

export default function SignInScreen() {
  const { session, loading, signIn, signUp } = useAuth();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [message, setMessage] = useState("");

  if (loading) {
    return (
      <SafeAreaView style={styles.container}>
        <ActivityIndicator size="large" />
      </SafeAreaView>
    );
  }

  if (session) {
    return <Redirect href="/" />;
  }

  const handleSignIn = async () => {
    try {
      console.log("SIGN IN BUTTON PRESSED");
      setSubmitting(true);
      setMessage("");

      if (!email.trim() || !password.trim()) {
        setMessage("Enter both email and password.");
        return;
      }

      await signIn(email.trim(), password);
      setMessage("Signed in successfully.");
    } catch (error: any) {
      console.log("SIGN IN ERROR", error);
      setMessage(error?.message ?? "Sign in failed.");
    } finally {
      setSubmitting(false);
    }
  };

  const handleSignUp = async () => {
    try {
      console.log("CREATE ACCOUNT BUTTON PRESSED");
      setSubmitting(true);
      setMessage("");

      if (!email.trim() || !password.trim()) {
        setMessage("Enter both email and password.");
        return;
      }

      if (password.trim().length < 6) {
        setMessage("Password should be at least 6 characters.");
        return;
      }

      await signUp(email.trim(), password);
      setMessage(
        "Account created. If email confirmation is enabled, check your email before signing in."
      );
    } catch (error: any) {
      console.log("SIGN UP ERROR", error);
      setMessage(error?.message ?? "Sign up failed.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.card}>
        <Text style={styles.title}>Sign in</Text>
        <Text style={styles.subtitle}>Continue with your email and password.</Text>

        <TextInput
          style={styles.input}
          autoCapitalize="none"
          autoCorrect={false}
          keyboardType="email-address"
          placeholder="Email"
          placeholderTextColor="#71717a"
          value={email}
          onChangeText={setEmail}
        />

        <TextInput
          style={styles.input}
          secureTextEntry
          placeholder="Password"
          placeholderTextColor="#71717a"
          value={password}
          onChangeText={setPassword}
        />

        {!!message && <Text style={styles.message}>{message}</Text>}

        <Pressable
          style={[styles.button, submitting && styles.buttonDisabled]}
          onPress={handleSignIn}
          disabled={submitting}
        >
          <Text style={styles.buttonText}>
            {submitting ? "Working..." : "Sign in"}
          </Text>
        </Pressable>

        <Pressable
          style={[styles.buttonSecondary, submitting && styles.buttonDisabled]}
          onPress={handleSignUp}
          disabled={submitting}
        >
          <Text style={styles.buttonText}>Create account</Text>
        </Pressable>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#0b0b0f",
    justifyContent: "center",
    padding: 24,
  },
  card: {
    backgroundColor: "#18181b",
    borderRadius: 16,
    padding: 20,
  },
  title: {
    color: "white",
    fontSize: 30,
    fontWeight: "700",
  },
  subtitle: {
    color: "#a1a1aa",
    marginTop: 8,
    marginBottom: 20,
    fontSize: 16,
  },
  input: {
    backgroundColor: "#27272a",
    color: "white",
    borderRadius: 10,
    paddingHorizontal: 14,
    paddingVertical: 14,
    marginBottom: 12,
  },
  message: {
    color: "#fbbf24",
    marginBottom: 12,
  },
  button: {
    backgroundColor: "#2563eb",
    paddingVertical: 14,
    borderRadius: 10,
    marginTop: 8,
  },
  buttonSecondary: {
    backgroundColor: "#3f3f46",
    paddingVertical: 14,
    borderRadius: 10,
    marginTop: 10,
  },
  buttonDisabled: {
    opacity: 0.6,
  },
  buttonText: {
    color: "white",
    textAlign: "center",
    fontWeight: "700",
    fontSize: 16,
  },
});