import 'package:flutter/material.dart';
import 'package:provider/provider.dart';
import 'package:qr_flutter/qr_flutter.dart';
import '../providers/app_state.dart';
import '../theme/srs_theme.dart';
import 'auth_screen.dart';

class IdCardScreen extends StatelessWidget {
  const IdCardScreen({super.key});

  @override
  Widget build(BuildContext context) {
    final app = context.watch<AppState>();
    if (app.user == null) {
      return Center(
        child: ElevatedButton.icon(
          style: ElevatedButton.styleFrom(backgroundColor: SrsTheme.navy900, foregroundColor: Colors.white),
          onPressed: () => Navigator.push(context, MaterialPageRoute(builder: (_) => const AuthScreen())),
          icon: const Icon(Icons.login),
          label: const Text('Login to view Digital QR ID Card'),
        ),
      );
    }

    if (app.cards.isEmpty) {
      return const Center(child: Text('No Digital ID Card issued yet.'));
    }

    return ListView.builder(
      padding: const EdgeInsets.all(16),
      itemCount: app.cards.length,
      itemBuilder: (_, i) {
        final c = app.cards[i] as Map<String, dynamic>;
        final isTemp = c['member_tier'] == 'TEMPORARY' || c['card_type'] == 'TEMP_ID_CARD';
        final qrUrl = 'http://localhost:3000/verify/${c['qr_token']}';

        return Container(
          margin: const EdgeInsets.only(bottom: 16),
          padding: const EdgeInsets.all(18),
          decoration: BoxDecoration(
            borderRadius: BorderRadius.circular(18),
            border: Border.all(color: isTemp ? Colors.amber : SrsTheme.saffron600, width: 2),
            gradient: LinearGradient(
              colors: isTemp
                  ? [const Color(0xFFFFFBEB), Colors.white]
                  : [SrsTheme.navy900, SrsTheme.navy800],
            ),
          ),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Row(
                mainAxisAlignment: MainAxisAlignment.spaceBetween,
                children: [
                  Row(
                    children: [
                      Image.asset('assets/logo.png', width: 32, height: 32, fit: BoxFit.contain),
                      const SizedBox(width: 8),
                      Text('शिव राष्ट्र सेना',
                          style: TextStyle(fontSize: 16, fontWeight: FontWeight.w800, color: isTemp ? SrsTheme.navy900 : SrsTheme.amber400)),
                    ],
                  ),
                  Chip(
                    label: Text(isTemp ? 'TEMPORARY' : 'FINAL MEMBER',
                        style: const TextStyle(fontSize: 10, fontWeight: FontWeight.bold)),
                  ),
                ],
              ),
              const SizedBox(height: 12),
              Row(
                children: [
                  Expanded(
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Text('${c['holder_name']}',
                            style: TextStyle(fontSize: 18, fontWeight: FontWeight.w900, color: isTemp ? SrsTheme.navy900 : Colors.white)),
                        const SizedBox(height: 4),
                        Text('${c['designation_snapshot']}',
                            style: TextStyle(fontSize: 12, fontWeight: FontWeight.w600, color: isTemp ? Colors.amber.shade900 : SrsTheme.saffron500)),
                        const SizedBox(height: 8),
                        Text('ID: ${c['card_number']}', style: TextStyle(fontSize: 11, color: isTemp ? Colors.black87 : Colors.white70)),
                        Text('Unit: ${c['org_unit_snapshot']}', style: TextStyle(fontSize: 11, color: isTemp ? Colors.black87 : Colors.white70)),
                      ],
                    ),
                  ),
                  Container(
                    padding: const EdgeInsets.all(6),
                    decoration: BoxDecoration(color: Colors.white, borderRadius: BorderRadius.circular(10)),
                    child: QrImageView(data: qrUrl, size: 96),
                  ),
                ],
              ),
            ],
          ),
        );
      },
    );
  }
}
