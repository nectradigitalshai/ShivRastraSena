import 'package:flutter/material.dart';
import 'package:provider/provider.dart';
import 'providers/app_state.dart';
import 'theme/srs_theme.dart';
import 'screens/home_shell.dart';

void main() {
  WidgetsFlutterBinding.ensureInitialized();
  runApp(
    ChangeNotifierProvider(
      create: (_) => AppState()..init(),
      child: const ShivRashtraSenaApp(),
    ),
  );
}

class ShivRashtraSenaApp extends StatelessWidget {
  const ShivRashtraSenaApp({super.key});

  @override
  Widget build(BuildContext context) {
    return MaterialApp(
      title: 'Shiv Rashtra Sena',
      debugShowCheckedModeBanner: false,
      theme: SrsTheme.lightTheme(),
      home: const HomeShell(),
    );
  }
}
