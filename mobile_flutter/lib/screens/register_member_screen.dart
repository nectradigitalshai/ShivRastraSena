import 'package:flutter/material.dart';
import 'package:provider/provider.dart';
import '../providers/app_state.dart';
import '../services/api_service.dart';
import '../theme/srs_theme.dart';

class RegisterMemberScreen extends StatefulWidget {
  const RegisterMemberScreen({super.key});
  @override
  State<RegisterMemberScreen> createState() => _RegisterMemberScreenState();
}

class _RegisterMemberScreenState extends State<RegisterMemberScreen> {
  final _name = TextEditingController();
  final _father = TextEditingController();
  final _dob = TextEditingController(text: '1998-01-15');
  final _mobile = TextEditingController();
  final _otp = TextEditingController();
  final _address = TextEditingController();
  final _pincode = TextEditingController(text: '274001');
  bool _otpSent = false;
  bool _otpVerified = false;
  bool _aiConsent = true;
  bool _waConsent = true;
  String? _status;

  Future<void> _sendOtp() async {
    try {
      final res = await ApiService.instance.post('/auth/otp/send', {'mobile': _mobile.text.trim(), 'purpose': 'REGISTRATION'});
      setState(() {
        _otpSent = true;
        _status = res['notice'] as String? ?? 'OTP sent!';
      });
    } catch (e) {
      setState(() => _status = '$e');
    }
  }

  Future<void> _verifyOtp() async {
    try {
      await ApiService.instance.post('/auth/otp/verify', {'mobile': _mobile.text.trim(), 'otp': _otp.text.trim(), 'purpose': 'REGISTRATION'});
      setState(() {
        _otpVerified = true;
        _status = 'OTP Verified!';
      });
    } catch (e) {
      setState(() => _status = '$e');
    }
  }

  Future<void> _submit() async {
    try {
      final res = await ApiService.instance.post('/auth/register-temp', {
        'full_name': _name.text.trim(),
        'father_or_husband_name': _father.text.trim(),
        'dob': _dob.text.trim(),
        'mobile': _mobile.text.trim(),
        'address': _address.text.trim(),
        'pincode': _pincode.text.trim(),
        'state_unit_id': 2,
        'district_unit_id': 5,
        'declaration_accepted': true,
        'consent_ai_call': _aiConsent,
        'consent_whatsapp': _waConsent,
      });
      if (!mounted) return;
      await context.read<AppState>().setSession(res['token'] as String, res['user'] as Map<String, dynamic>);
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(SnackBar(content: Text('Temp ID Created: ${res['tempMemberNo']}')));
        Navigator.pop(context);
      }
    } catch (e) {
      setState(() => _status = '$e');
    }
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(title: const Text('Free Temporary Membership')),
      body: ListView(
        padding: const EdgeInsets.all(16),
        children: [
          if (_status != null) Card(color: const Color(0xFFECFDF5), child: Padding(padding: const EdgeInsets.all(10), child: Text(_status!, style: const TextStyle(fontSize: 12)))),
          const SizedBox(height: 8),
          TextField(controller: _name, decoration: const InputDecoration(labelText: 'पूरा नाम / Full Name')),
          const SizedBox(height: 10),
          TextField(controller: _father, decoration: const InputDecoration(labelText: 'पिता/पति का नाम')),
          const SizedBox(height: 10),
          TextField(controller: _dob, decoration: const InputDecoration(labelText: 'DOB (YYYY-MM-DD)')),
          const SizedBox(height: 10),
          Row(
            children: [
              Expanded(child: TextField(controller: _mobile, keyboardType: TextInputType.phone, decoration: const InputDecoration(labelText: 'Mobile (10 digits)'))),
              const SizedBox(width: 8),
              ElevatedButton(onPressed: _otpVerified ? null : _sendOtp, child: Text(_otpSent ? 'Resend' : 'Send OTP')),
            ],
          ),
          if (_otpSent && !_otpVerified) ...[
            const SizedBox(height: 10),
            Row(
              children: [
                Expanded(child: TextField(controller: _otp, decoration: const InputDecoration(labelText: 'OTP (123456)'))),
                const SizedBox(width: 8),
                ElevatedButton(onPressed: _verifyOtp, child: const Text('Verify')),
              ],
            ),
          ],
          const SizedBox(height: 10),
          TextField(controller: _address, decoration: const InputDecoration(labelText: 'पूरा पता / Address')),
          const SizedBox(height: 10),
          TextField(controller: _pincode, decoration: const InputDecoration(labelText: 'Pincode')),
          CheckboxListTile(value: _aiConsent, onChanged: (v) => setState(() => _aiConsent = v ?? false), title: const Text('AI Voice Call Consent', style: TextStyle(fontSize: 12))),
          CheckboxListTile(value: _waConsent, onChanged: (v) => setState(() => _waConsent = v ?? false), title: const Text('WhatsApp Updates Consent', style: TextStyle(fontSize: 12))),
          const SizedBox(height: 12),
          ElevatedButton(
            style: ElevatedButton.styleFrom(backgroundColor: SrsTheme.saffron600, foregroundColor: Colors.white, padding: const EdgeInsets.symmetric(vertical: 14)),
            onPressed: _otpVerified ? _submit : null,
            child: const Text('Submit Temporary Membership'),
          ),
        ],
      ),
    );
  }
}
