import React, { useCallback, useEffect, useState } from "react";
import {
  Platform,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
  useWindowDimensions,
} from "react-native";

export default function App() {
  const { width, height } = useWindowDimensions();
  const isWeb = Platform.OS === "web";

  // ── Layout ──────────────────────────────────────────────────────────────────
  const COLS    = 4;
  const ROWS    = 5;
  const GAP     = isWeb ? 12 : Math.round(Math.min(width, height) * 0.025);
  const PAD_H   = isWeb ? 14 : Math.round(width * 0.04);
  const PAD_BOT = isWeb ? 28 : 40;
  const PAD_TOP = 8;
  const CARD_W  = isWeb ? 320 : width;

  // Solve btnSize so everything fits the screen on phone
  const maxBtnFromWidth   = Math.floor((CARD_W - PAD_H * 2 - GAP * (COLS - 1)) / COLS);
  const btnSizeFromHeight = Math.floor(
    (height - (ROWS - 1) * GAP - PAD_BOT - PAD_TOP) / (ROWS + 1.7)
  );
  const btnSize  = isWeb ? maxBtnFromWidth : Math.min(maxBtnFromWidth, btnSizeFromHeight);
  const zeroW    = btnSize * 2 + GAP;
  const keypadH  = ROWS * btnSize + (ROWS - 1) * GAP + PAD_BOT + PAD_TOP;
  const displayH = isWeb ? 120 : height - keypadH;
  const CARD_H   = displayH + keypadH;
  const btnFont  = Math.round(btnSize * 0.36);
  const dispFont = Math.round(displayH * 0.4);

  // ── State ───────────────────────────────────────────────────────────────────
  const [current,       setCurrent]       = useState("0");
  const [previous,      setPrevious]      = useState(null);
  const [operator,      setOperator]      = useState(null);
  const [waitingForNew, setWaitingForNew] = useState(false);
  const [activeOp,      setActiveOp]      = useState(null);

  // ── Handler ─────────────────────────────────────────────────────────────────
  const handlePress = useCallback((value) => {
    if (typeof value === "number" || value === ".") {
      if (current === "Error") {
        setCurrent(value === "." ? "0." : String(value));
        setPrevious(null); setOperator(null); setActiveOp(null); setWaitingForNew(false);
        return;
      }
      if (waitingForNew) {
        setCurrent(value === "." ? "0." : String(value));
        setWaitingForNew(false);
      } else {
        if (value === "." && current.includes(".")) return;
        setCurrent(current === "0" && value !== "." ? String(value) : current + value);
      }
      return;
    }
    if (value === "C") {
      setCurrent("0"); setPrevious(null); setOperator(null); setActiveOp(null); setWaitingForNew(false);
      return;
    }
    if (value === "⌫") {
      if (current === "Error") {
        setCurrent("0"); setPrevious(null); setOperator(null); setActiveOp(null); setWaitingForNew(false);
        return;
      }
      setCurrent(
        current.length <= 1 || (current.length === 2 && current.startsWith("-"))
          ? "0" : current.slice(0, -1)
      );
      return;
    }
    if (value === "%") {
      if (current !== "Error" && !waitingForNew)
        setCurrent(String(parseFloat(current) / 100));
      return;
    }
    if (["/", "×", "-", "+"].includes(value)) {
      if (current === "Error") return;
      setOperator(value === "×" ? "*" : value);
      setActiveOp(value);
      setPrevious(current);
      setWaitingForNew(true);
      return;
    }
    if (value === "=") {
      if (!operator || !previous || current === "Error") return;
      const cur  = parseFloat(current);
      const prev = parseFloat(previous);
      let result;
      switch (operator) {
        case "+": result = prev + cur; break;
        case "-": result = prev - cur; break;
        case "*": result = prev * cur; break;
        case "/":
          if (cur === 0) {
            setCurrent("Error"); setOperator(null); setActiveOp(null);
            setPrevious(null); setWaitingForNew(true);
            return;
          }
          result = prev / cur; break;
        default: return;
      }
      setCurrent(String(Math.round(result * 1e7) / 1e7));
      setOperator(null); setActiveOp(null); setPrevious(null); setWaitingForNew(true);
    }
  }, [current, previous, operator, waitingForNew]);

  // ── Keyboard (web only) ──────────────────────────────────────────────────────
  useEffect(() => {
    if (!isWeb) return;
    const map = {
      "*": "×", "/": "/", "+": "+", "-": "-",
      Enter: "=", "=": "=", Backspace: "⌫", Escape: "C", Delete: "C",
    };
    const onKey = (e) => {
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      const v = map[e.key];
      if (v)                                { e.preventDefault(); handlePress(v); }
      else if (e.key >= "0" && e.key <= "9") handlePress(Number(e.key));
      else if (e.key === ".")               handlePress(".");
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [handlePress, isWeb]);

  // ── Button ───────────────────────────────────────────────────────────────────
  // Uses marginRight instead of gap (gap on View not supported in all RN versions)
  const Btn = ({ label, type, wide, customPress, last }) => {
    const highlighted = type === "operator" && activeOp === label && waitingForNew;
    const w  = wide ? zeroW : btnSize;
    const bg = highlighted         ? "#fff"
             : type === "operator" ? "#FF9500"
             : type === "clear"    ? "#A5A5A5"
             : type === "utility"  ? "#636363"
             : "#333333";
    const tc = highlighted      ? "#FF9500"
             : type === "clear" ? "#000"
             : "#fff";
    return (
      <TouchableOpacity
        activeOpacity={0.6}
        onPress={customPress || (() => handlePress(label))}
        style={{
          width: w,
          height: btnSize,
          borderRadius: btnSize,
          backgroundColor: bg,
          alignItems: wide ? "flex-start" : "center",
          justifyContent: "center",
          paddingLeft: wide ? Math.round(btnSize * 0.36) : 0,
          marginRight: last ? 0 : GAP,
          ...(isWeb ? { cursor: "pointer" } : {}),
        }}
      >
        <Text style={{ fontSize: btnFont, color: tc, fontWeight: "500" }}>
          {label}
        </Text>
      </TouchableOpacity>
    );
  };

  // ── Render ───────────────────────────────────────────────────────────────────
  return (
    <View style={styles.page}>
      <View style={{
        width: CARD_W,
        height: CARD_H,
        backgroundColor: "#000",
        borderRadius: isWeb ? 44 : 0,
        overflow: "hidden",
        ...(isWeb ? { boxShadow: "0 20px 60px rgba(0,0,0,0.85)" } : {}),
      }}>

        {/* Display */}
        <View style={{
          width: CARD_W,
          height: displayH,
          justifyContent: "flex-end",
          alignItems: "flex-end",
          paddingHorizontal: PAD_H + 8,
          paddingBottom: 16,
        }}>
          {previous !== null && (
            <Text style={{ color: "#555", fontSize: btnFont * 0.85, marginBottom: 4 }}>
              {previous} {activeOp}
            </Text>
          )}
          <Text
            numberOfLines={1}
            adjustsFontSizeToFit
            style={{ color: "#fff", fontSize: dispFont, fontWeight: "200", letterSpacing: -2 }}
          >
            {current}
          </Text>
        </View>

        {/* Keypad */}
        <View style={{ paddingHorizontal: PAD_H, paddingTop: PAD_TOP, paddingBottom: PAD_BOT }}>

          <View style={[styles.row, { marginBottom: GAP }]}>
            <Btn label="C"  type="clear"    />
            <Btn label="⌫"  type="utility"  />
            <Btn label="%"  type="utility"  />
            <Btn label="/"  type="operator" last />
          </View>

          <View style={[styles.row, { marginBottom: GAP }]}>
            <Btn label={7} /><Btn label={8} /><Btn label={9} />
            <Btn label="×" type="operator" last />
          </View>

          <View style={[styles.row, { marginBottom: GAP }]}>
            <Btn label={4} /><Btn label={5} /><Btn label={6} />
            <Btn label="-" type="operator" last />
          </View>

          <View style={[styles.row, { marginBottom: GAP }]}>
            <Btn label={1} /><Btn label={2} /><Btn label={3} />
            <Btn label="+" type="operator" last />
          </View>

          <View style={styles.row}>
            <Btn label="0" wide customPress={() => handlePress(0)} />
            <Btn label="." />
            <Btn label="=" type="operator" last />
          </View>

        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  page: {
    flex: 1,
    backgroundColor: "#1c1c1e",
    alignItems: "center",
    justifyContent: "center",
  },
  row: {
    flexDirection: "row",
  },
});