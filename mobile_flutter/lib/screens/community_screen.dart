import 'package:flutter/material.dart';
import 'package:provider/provider.dart';
import '../providers/app_state.dart';
import '../services/api_service.dart';
import '../theme/srs_theme.dart';

class CommunityScreen extends StatefulWidget {
  const CommunityScreen({super.key});
  @override
  State<CommunityScreen> createState() => _CommunityScreenState();
}

class _CommunityScreenState extends State<CommunityScreen> {
  List<dynamic> notices = [];
  List<dynamic> gallery = [];

  @override
  void initState() {
    super.initState();
    _load();
  }

  Future<void> _load() async {
    try {
      final n = await ApiService.instance.get('/notices');
      final m = await ApiService.instance.get('/media');
      if (mounted) {
        setState(() {
          notices = (n['notices'] as List<dynamic>?) ?? [];
          gallery = (m['assets'] as List<dynamic>?) ?? [];
        });
      }
    } catch (_) {}
  }

  @override
  Widget build(BuildContext context) {
    final app = context.watch<AppState>();
    return ListView(
      padding: const EdgeInsets.all(14),
      children: [
        Text(app.tr('आधिकारिक सूचनाएँ', 'Official Notices'),
            style: const TextStyle(fontSize: 16, fontWeight: FontWeight.w800, color: SrsTheme.navy900)),
        const SizedBox(height: 8),
        ...notices.map((n) => Card(
              margin: const EdgeInsets.only(bottom: 8),
              child: ListTile(
                leading: const Icon(Icons.campaign, color: SrsTheme.saffron600),
                title: Text(app.lang == 'hi' ? '${n['title_hi']}' : '${n['title_en']}', style: const TextStyle(fontSize: 13, fontWeight: FontWeight.bold)),
                subtitle: Text('${n['body']}', maxLines: 3, overflow: TextOverflow.ellipsis, style: const TextStyle(fontSize: 11)),
              ),
            )),
        const SizedBox(height: 16),
        Text(app.tr('केंद्रीय मीडिया गैलरी', 'Central Media Gallery'),
            style: const TextStyle(fontSize: 16, fontWeight: FontWeight.w800, color: SrsTheme.navy900)),
        const SizedBox(height: 8),
        ...gallery.map((g) => Card(
              margin: const EdgeInsets.only(bottom: 8),
              child: ListTile(
                leading: const Icon(Icons.photo_library, color: SrsTheme.navy900),
                title: Text('${g['title']}', style: const TextStyle(fontSize: 13, fontWeight: FontWeight.bold)),
                subtitle: Text('${g['district_hi'] ?? ''} • Single Upload Auto-Linked', style: const TextStyle(fontSize: 11)),
              ),
            )),
      ],
    );
  }
}
