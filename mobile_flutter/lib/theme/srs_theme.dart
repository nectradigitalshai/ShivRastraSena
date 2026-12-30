import 'package:flutter/material.dart';

class SrsTheme {
  static const Color navy950 = Color(0xFF31050A); // Royal Maroon Deep
  static const Color navy900 = Color(0xFF4A0B13); // Royal Maroon Primary
  static const Color navy800 = Color(0xFF64131E); // Royal Maroon Mid
  static const Color saffron600 = Color(0xFFEE6600); // Active Saffron
  static const Color saffron500 = Color(0xFFFD7102); // Saffron Ribbon
  static const Color amber400 = Color(0xFFE2BB80); // Antique Gold
  static const Color surface = Color(0xFFFFFAEE); // Warm Ivory Cream

  static ThemeData lightTheme() {
    return ThemeData(
      useMaterial3: true,
      scaffoldBackgroundColor: surface,
      colorScheme: ColorScheme.fromSeed(
        seedColor: saffron600,
        primary: navy900,
        secondary: saffron600,
      ),
      appBarTheme: const AppBarTheme(
        backgroundColor: navy900,
        foregroundColor: Colors.white,
        elevation: 0,
      ),
      cardTheme: CardTheme(
        color: Colors.white,
        elevation: 1,
        shape: RoundedRectangleBorder(
          borderRadius: BorderRadius.circular(14),
          side: const BorderSide(color: Color(0xFFE2E8F0)),
        ),
      ),
      inputDecorationTheme: InputDecorationTheme(
        filled: true,
        fillColor: Colors.white,
        contentPadding: const EdgeInsets.symmetric(horizontal: 14, vertical: 12),
        border: OutlineInputBorder(
          borderRadius: BorderRadius.circular(10),
          borderSide: const BorderSide(color: Color(0xFFCBD5E1)),
        ),
        focusedBorder: OutlineInputBorder(
          borderRadius: BorderRadius.circular(10),
          borderSide: const BorderSide(color: saffron600, width: 1.8),
        ),
      ),
    );
  }
}
