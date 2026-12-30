import 'package:flutter/material.dart';
import 'package:provider/provider.dart';
import '../providers/app_state.dart';
import '../services/api_service.dart';
import '../theme/srs_theme.dart';

class AuthScreen extends StatefulWidget {
  const AuthScreen({super.key});
  @override
  State<AuthScreen> createState() => _AuthScreenState();
}

class _AuthScreenState extends State<AuthScreen> {
  final _mobile = TextEditingController(text: '9800000001');
  final _pass = TextEditingController(text: 'Member@123');
  bool _busy = false;
  String? _err;

  Future<void> _login() async {
    setState(() {
      _busy = true;
      _err = null;
    });
    try {
      final res = await ApiService.instance.post('/auth/login', {
        'identifier': _mobile.text.trim(),
        'password': _pass.text,
        'platform': 'ANDROID',
      });
      if (!mounted) return;
      await context.read<AppState>().setSession(res['token'] as String, res['user'] as Map<String, dynamic>);
      if (mounted) Navigator.pop(context);
    } catch (e) {
      setState(() => _err = e.toString());
    } finally {
      if (mounted) setState(() => _busy = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(title: const Text('Member / Admin Login')),
      body: Padding(
        padding: const EdgeInsets.all(20),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            const Text('शिव राष्ट्र सेना लॉगिन', style: TextStyle(fontSize: 22, fontWeight: FontWeight.w800, color: SrsTheme.navy900)),
            const SizedBox(height: 16),
            TextField(controller: _mobile, keyboardType: TextInputType.phone, decoration: const InputDecoration(labelText: 'Mobile Number')),
            const SizedBox(height: 12),
            TextField(controller: _pass, obscureText: true, decoration: const InputDecoration(labelText: 'Password')),
            if (_err != null) Padding(padding: const EdgeInsets.only(top: 10), child: Text(_err!, style: const TextStyle(color: Colors.red, fontSize: 12))),
            const SizedBox(height: 18),
            ElevatedButton(
              style: ElevatedButton.styleFrom(backgroundColor: SrsTheme.saffron600, foregroundColor: Colors.white, padding: const EdgeInsets.symmetric(vertical: 14)),
              onPressed: _busy ? null : _login,
              child: Text(_busy ? 'Signing in...' : 'Sign In'),
            ),
            const SizedBox(height: 12),
            const Text('Demo Member: 9800000001 / Member@123\nDemo National Admin: 9000000002 / National@123',
                textAlign: TextAlign.center, style: TextStyle(fontSize: 11, color: Colors.black54)),
          ],
        ),
      ),
    );
  }
}
