import 'package:flutter/material.dart';
import 'package:provider/provider.dart';
import '../providers/app_state.dart';
import '../services/api_service.dart';
import '../theme/srs_theme.dart';
import 'directory_screen.dart';
import 'events_screen.dart';
import 'id_card_screen.dart';
import 'community_screen.dart';
import 'auth_screen.dart';
import 'register_member_screen.dart';

class HomeShell extends StatefulWidget {
  const HomeShell({super.key});

  @override
  State<HomeShell> createState() => _HomeShellState();
}

class _HomeShellState extends State<HomeShell> {
  int _index = 0;

  @override
  Widget build(BuildContext context) {
    final app = context.watch<AppState>();
    final screens = [
      const _DashboardHomeTab(),
      const DirectoryScreen(),
      const EventsScreen(),
      const IdCardScreen(),
      const CommunityScreen(),
    ];

    return Scaffold(
      appBar: AppBar(
        title: Row(
          children: [
            Image.asset('assets/logo.png', width: 38, height: 38, fit: BoxFit.contain),
            const SizedBox(width: 10),
            Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(app.tr('शिव राष्ट्र सेना', 'Shiv Rashtra Sena'),
                    style: const TextStyle(fontSize: 16, fontWeight: FontWeight.w800)),
                const Text('ONE ORGANIZATION – ONE DIGITAL PLATFORM',
                    style: TextStyle(fontSize: 8.5, color: SrsTheme.amber400, letterSpacing: 0.5)),
              ],
            ),
          ],
        ),
        actions: [
          TextButton(
            onPressed: app.toggleLang,
            child: Text(app.lang == 'hi' ? 'EN' : 'हिं',
                style: const TextStyle(color: SrsTheme.amber400, fontWeight: FontWeight.bold)),
          ),
          if (app.user == null)
            IconButton(
              icon: const Icon(Icons.login),
              onPressed: () => Navigator.push(context, MaterialPageRoute(builder: (_) => const AuthScreen())),
            )
          else
            IconButton(
              icon: const Icon(Icons.logout),
              onPressed: app.logout,
            ),
        ],
      ),
      body: screens[_index],
      bottomNavigationBar: NavigationBar(
        selectedIndex: _index,
        onDestinationSelected: (i) => setState(() => _index = i),
        destinations: [
          NavigationDestination(icon: const Icon(Icons.home_outlined), selectedIcon: const Icon(Icons.home), label: app.tr('होम', 'Home')),
          NavigationDestination(icon: const Icon(Icons.account_tree_outlined), selectedIcon: const Icon(Icons.account_tree), label: app.tr('संगठन', 'My Org')),
          NavigationDestination(icon: const Icon(Icons.event_outlined), selectedIcon: const Icon(Icons.event), label: app.tr('कार्यक्रम', 'Events')),
          NavigationDestination(icon: const Icon(Icons.badge_outlined), selectedIcon: const Icon(Icons.badge), label: app.tr('आईडी कार्ड', 'ID Card')),
          NavigationDestination(icon: const Icon(Icons.forum_outlined), selectedIcon: const Icon(Icons.forum), label: app.tr('संपर्क', 'More')),
        ],
      ),
    );
  }
}

class _DashboardHomeTab extends StatefulWidget {
  const _DashboardHomeTab();
  @override
  State<_DashboardHomeTab> createState() => _DashboardHomeTabState();
}

class _DashboardHomeTabState extends State<_DashboardHomeTab> {
  Map<String, dynamic>? stats;
  List<dynamic> news = [];

  @override
  void initState() {
    super.initState();
    _load();
  }

  Future<void> _load() async {
    try {
      final s = await ApiService.instance.get('/analytics/dashboard');
      final n = await ApiService.instance.get('/news');
      if (mounted) {
        setState(() {
          stats = s;
          news = (n['articles'] as List<dynamic>?) ?? [];
        });
      }
    } catch (_) {}
  }

  @override
  Widget build(BuildContext context) {
    final app = context.watch<AppState>();
    final mem = stats?['membership'] as Map<String, dynamic>?;
    final org = stats?['organization'] as Map<String, dynamic>?;

    return RefreshIndicator(
      onRefresh: _load,
      child: ListView(
        padding: const EdgeInsets.all(16),
        children: [
          Container(
            padding: const EdgeInsets.all(20),
            decoration: BoxDecoration(
              gradient: const LinearGradient(
                colors: [SrsTheme.navy950, SrsTheme.navy800],
                begin: Alignment.topLeft,
                end: Alignment.bottomRight,
              ),
              borderRadius: BorderRadius.circular(18),
            ),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(
                  app.user != null
                      ? '${app.tr("जय हिंद", "Jai Hind")}, ${app.user!['full_name']}'
                      : app.tr('एक संगठन – एक डिजिटल प्लेटफॉर्म', 'One Organization – One Digital Platform'),
                  style: const TextStyle(color: Colors.white, fontSize: 19, fontWeight: FontWeight.w800),
                ),
                const SizedBox(height: 6),
                Text(
                  app.tr(
                    'राष्ट्रीय मुख्यालय से ग्राम पंचायत तक डिजिटल सदस्यता, AI कॉल, WhatsApp एवं कार्यक्रम प्रबंधन।',
                    'National HQ to Gram Panchayat connected via digital membership, events, AI calling & WhatsApp.',
                  ),
                  style: const TextStyle(color: Color(0xFFCBD5E1), fontSize: 12),
                ),
                const SizedBox(height: 14),
                if (app.user == null)
                  Wrap(
                    spacing: 10,
                    children: [
                      ElevatedButton.icon(
                        style: ElevatedButton.styleFrom(backgroundColor: SrsTheme.saffron600, foregroundColor: Colors.white),
                        onPressed: () => Navigator.push(context, MaterialPageRoute(builder: (_) => const RegisterMemberScreen())),
                        icon: const Icon(Icons.person_add, size: 16),
                        label: Text(app.tr('निःशुल्क सदस्य बनें', 'Join Free')),
                      ),
                      OutlinedButton(
                        style: OutlinedButton.styleFrom(foregroundColor: Colors.white, side: const BorderSide(color: Colors.white54)),
                        onPressed: () => Navigator.push(context, MaterialPageRoute(builder: (_) => const AuthScreen())),
                        child: Text(app.tr('लॉगिन', 'Sign In')),
                      ),
                    ],
                  ),
              ],
            ),
          ),
          const SizedBox(height: 16),
          GridView.count(
            shrinkWrap: true,
            physics: const NeverScrollableScrollPhysics(),
            crossAxisCount: 2,
            crossAxisSpacing: 10,
            mainAxisSpacing: 10,
            childAspectRatio: 1.55,
            children: [
              _kpi(app.tr('स्थायी सदस्य', 'Final Members'), '${mem?['totalFinalMembers'] ?? '-'}', Colors.green),
              _kpi(app.tr('अस्थायी आवेदन', 'Temp Members'), '${mem?['totalTemporaryMembers'] ?? '-'}', Colors.amber.shade800),
              _kpi(app.tr('पदाधिकारी', 'Office Bearers'), '${org?['totalOfficeBearers'] ?? '-'}', SrsTheme.navy900),
              _kpi(app.tr('रिक्त पद', 'Vacant Positions'), '${org?['vacantPositions'] ?? '-'}', Colors.red.shade700),
            ],
          ),
          const SizedBox(height: 20),
          Text(app.tr('नवीनतम समाचार', 'Latest News'),
              style: const TextStyle(fontSize: 16, fontWeight: FontWeight.w800, color: SrsTheme.navy900)),
          const SizedBox(height: 8),
          ...news.map((a) => Card(
                margin: const EdgeInsets.only(bottom: 10),
                child: ListTile(
                  leading: const CircleAvatar(backgroundColor: Color(0xFFFFEDD5), child: Icon(Icons.article, color: SrsTheme.saffron600)),
                  title: Text(app.lang == 'hi' ? '${a['title_hi']}' : '${a['title_en']}',
                      style: const TextStyle(fontSize: 13, fontWeight: FontWeight.bold)),
                  subtitle: Text('${a['summary'] ?? ''}', maxLines: 2, overflow: TextOverflow.ellipsis, style: const TextStyle(fontSize: 11)),
                ),
              )),
        ],
      ),
    );
  }

  Widget _kpi(String label, String value, Color color) {
    return Card(
      child: Padding(
        padding: const EdgeInsets.all(14),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          mainAxisAlignment: MainAxisAlignment.center,
          children: [
            Text(value, style: TextStyle(fontSize: 26, fontWeight: FontWeight.w900, color: color)),
            Text(label, style: const TextStyle(fontSize: 11, color: Colors.black54)),
          ],
        ),
      ),
    );
  }
}
