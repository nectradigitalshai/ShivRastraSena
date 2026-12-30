import 'package:flutter/material.dart';
import 'package:provider/provider.dart';
import '../providers/app_state.dart';
import '../services/api_service.dart';
import '../theme/srs_theme.dart';

class EventsScreen extends StatefulWidget {
  const EventsScreen({super.key});
  @override
  State<EventsScreen> createState() => _EventsScreenState();
}

class _EventsScreenState extends State<EventsScreen> {
  List<dynamic> events = [];
  bool loading = true;

  @override
  void initState() {
    super.initState();
    _load();
  }

  Future<void> _load() async {
    try {
      final res = await ApiService.instance.get('/events?public_only=true');
      if (mounted) setState(() => events = (res['events'] as List<dynamic>?) ?? []);
    } finally {
      if (mounted) setState(() => loading = false);
    }
  }

  Future<void> _sendRsvp(int eventId, String status, {String? reasonCode}) async {
    try {
      await ApiService.instance.post('/events/$eventId/rsvp', {
        'response_status': status,
        if (reasonCode != null) 'decline_reason_code': reasonCode,
        'channel': 'APP',
      });
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          const SnackBar(content: Text('RSVP दर्ज हो गया! / Response saved.')),
        );
      }
      _load();
    } catch (e) {
      if (mounted) ScaffoldMessenger.of(context).showSnackBar(SnackBar(content: Text('$e')));
    }
  }

  void _showDeclineSheet(int eventId) {
    final reasons = [
      ['TRAVELING', 'बाहर जाना है।'],
      ['HEALTH_ISSUE', 'स्वास्थ्य समस्या।'],
      ['FAMILY_WORK', 'पारिवारिक कार्य।'],
      ['PERSONAL_WORK', 'व्यक्तिगत कार्य।'],
      ['BUSINESS_WORK', 'व्यावसायिक कार्य।'],
      ['NOT_INTERESTED', 'संगठन में रुचि नहीं है।'],
      ['OTHER', 'अन्य कारण।'],
    ];
    showModalBottomSheet(
      context: context,
      builder: (_) => ListView(
        padding: const EdgeInsets.all(16),
        children: [
          const Text('उपस्थित न हो पाने का कारण चुनें', style: TextStyle(fontWeight: FontWeight.bold, fontSize: 16)),
          const SizedBox(height: 8),
          ...reasons.map((r) => ListTile(
                title: Text(r[1]),
                onTap: () {
                  Navigator.pop(context);
                  _sendRsvp(eventId, 'NOT_ATTENDING', reasonCode: r[0]);
                },
              )),
        ],
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    final app = context.watch<AppState>();
    if (loading) return const Center(child: CircularProgressIndicator());

    return RefreshIndicator(
      onRefresh: _load,
      child: ListView.builder(
        padding: const EdgeInsets.all(14),
        itemCount: events.length,
        itemBuilder: (_, i) {
          final ev = events[i] as Map<String, dynamic>;
          return Card(
            margin: const EdgeInsets.only(bottom: 12),
            child: Padding(
              padding: const EdgeInsets.all(14),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Row(
                    mainAxisAlignment: MainAxisAlignment.spaceBetween,
                    children: [
                      Chip(label: Text('${ev['event_date']}', style: const TextStyle(fontSize: 11))),
                      Text('${ev['district_hi'] ?? ev['state_hi']}', style: const TextStyle(fontSize: 11, color: SrsTheme.saffron600, fontWeight: FontWeight.bold)),
                    ],
                  ),
                  Text(app.lang == 'hi' ? '${ev['title_hi']}' : '${ev['title_en']}',
                      style: const TextStyle(fontSize: 16, fontWeight: FontWeight.w800, color: SrsTheme.navy900)),
                  const SizedBox(height: 4),
                  Text('${ev['venue_name']} • ${ev['start_time']}', style: const TextStyle(fontSize: 12, color: Colors.black54)),
                  const SizedBox(height: 8),
                  Text('Invited: ${ev['total_invited']}  •  RSVP Yes: ${ev['rsvp_attending']}  •  QR Attended: ${ev['actual_attendance']}',
                      style: const TextStyle(fontSize: 11, fontWeight: FontWeight.w600)),
                  if (app.user != null) ...[
                    const SizedBox(height: 10),
                    Wrap(
                      spacing: 8,
                      children: [
                        ElevatedButton(
                          style: ElevatedButton.styleFrom(backgroundColor: SrsTheme.saffron600, foregroundColor: Colors.white),
                          onPressed: () => _sendRsvp(ev['id'] as int, 'ATTENDING'),
                          child: const Text('उपस्थित रहूँगा', style: TextStyle(fontSize: 11)),
                        ),
                        OutlinedButton(
                          onPressed: () => _showDeclineSheet(ev['id'] as int),
                          child: const Text('नहीं आ पाऊँगा', style: TextStyle(fontSize: 11)),
                        ),
                        OutlinedButton(
                          onPressed: () => _sendRsvp(ev['id'] as int, 'NOT_SURE'),
                          child: const Text('निश्चित नहीं', style: TextStyle(fontSize: 11)),
                        ),
                      ],
                    ),
                  ],
                ],
              ),
            ),
          );
        },
      ),
    );
  }
}
