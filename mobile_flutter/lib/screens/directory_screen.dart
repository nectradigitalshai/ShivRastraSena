import 'package:flutter/material.dart';
import 'package:provider/provider.dart';
import '../providers/app_state.dart';
import '../services/api_service.dart';
import '../theme/srs_theme.dart';

class DirectoryScreen extends StatefulWidget {
  const DirectoryScreen({super.key});
  @override
  State<DirectoryScreen> createState() => _DirectoryScreenState();
}

class _DirectoryScreenState extends State<DirectoryScreen> {
  int unitId = 1;
  Map<String, dynamic>? data;
  bool loading = true;

  @override
  void initState() {
    super.initState();
    _load(1);
  }

  Future<void> _load(int id) async {
    setState(() {
      loading = true;
      unitId = id;
    });
    try {
      final res = await ApiService.instance.get('/org/directory/$id');
      if (mounted) setState(() => data = res);
    } finally {
      if (mounted) setState(() => loading = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final app = context.watch<AppState>();
    if (loading) return const Center(child: CircularProgressIndicator());
    final crumbs = (data?['breadcrumbs'] as List<dynamic>?) ?? [];
    final children = (data?['children'] as List<dynamic>?) ?? [];
    final bearers = (data?['officeBearers'] as List<dynamic>?) ?? [];
    final counts = (data?['counts'] as Map<String, dynamic>?) ?? {};

    return ListView(
      padding: const EdgeInsets.all(14),
      children: [
        Wrap(
          spacing: 6,
          children: crumbs.map<Widget>((b) {
            return ActionChip(
              label: Text(app.lang == 'hi' ? '${b['name_hi']}' : '${b['name_en']}', style: const TextStyle(fontSize: 11)),
              backgroundColor: b['id'] == unitId ? SrsTheme.navy900 : Colors.white,
              labelStyle: TextStyle(color: b['id'] == unitId ? Colors.white : SrsTheme.navy900),
              onPressed: () => _load(b['id'] as int),
            );
          }).toList(),
        ),
        const SizedBox(height: 12),
        Card(
          child: Padding(
            padding: const EdgeInsets.all(14),
            child: Row(
              mainAxisAlignment: MainAxisAlignment.spaceAround,
              children: [
                _stat('Occupied', '${counts['occupiedSeats'] ?? 0}'),
                _stat('Vacant', '${counts['vacantSeats'] ?? 0}'),
                _stat('Final', '${counts['finalMembers'] ?? 0}'),
                _stat('Temp', '${counts['temporaryMembers'] ?? 0}'),
              ],
            ),
          ),
        ),
        if (children.isNotEmpty) ...[
          const SizedBox(height: 14),
          Text(app.tr('अधीनस्थ इकाइयाँ', 'Sub-Units'), style: const TextStyle(fontWeight: FontWeight.bold, fontSize: 15)),
          const SizedBox(height: 6),
          ...children.map((c) => Card(
                margin: const EdgeInsets.only(bottom: 8),
                child: ListTile(
                  title: Text(app.lang == 'hi' ? '${c['name_hi']}' : '${c['name_en']}', style: const TextStyle(fontWeight: FontWeight.bold, fontSize: 13)),
                  subtitle: Text('${c['level_code']} • Office Bearers: ${c['active_office_bearers']}', style: const TextStyle(fontSize: 11)),
                  trailing: const Icon(Icons.chevron_right, color: SrsTheme.saffron600),
                  onTap: () => _load(c['id'] as int),
                ),
              )),
        ],
        const SizedBox(height: 14),
        Text(app.tr('पदाधिकारी सूची', 'Active Office Bearers'), style: const TextStyle(fontWeight: FontWeight.bold, fontSize: 15)),
        const SizedBox(height: 6),
        if (bearers.isEmpty)
          const Padding(padding: EdgeInsets.all(16), child: Text('No direct office bearers at this unit.', style: TextStyle(fontSize: 12, color: Colors.black54)))
        else
          ...bearers.map((ob) => Card(
                margin: const EdgeInsets.only(bottom: 8),
                child: ListTile(
                  leading: const CircleAvatar(backgroundColor: SrsTheme.navy900, child: Icon(Icons.person, color: SrsTheme.amber400)),
                  title: Text('${ob['holder_name']}', style: const TextStyle(fontWeight: FontWeight.bold, fontSize: 13)),
                  subtitle: Text('${app.lang == 'hi' ? ob['position_hi'] : ob['position_en']}\nAppt: ${ob['appointment_no']}'),
                  isThreeLine: true,
                ),
              )),
      ],
    );
  }

  Widget _stat(String l, String v) => Column(
        children: [
          Text(v, style: const TextStyle(fontSize: 18, fontWeight: FontWeight.w800, color: SrsTheme.navy900)),
          Text(l, style: const TextStyle(fontSize: 10, color: Colors.black54)),
        ],
      );
}
