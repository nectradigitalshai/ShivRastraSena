import 'package:flutter/material.dart';
import '../services/api_service.dart';

class AppState extends ChangeNotifier {
  String lang = 'hi';
  Map<String, dynamic>? user;
  List<dynamic> cards = [];
  List<dynamic> consents = [];
  bool ready = false;

  Future<void> init() async {
    final token = await ApiService.instance.getToken();
    if (token != null) {
      try {
        await refreshMe();
      } catch (_) {
        await ApiService.instance.setToken(null);
      }
    }
    ready = true;
    notifyListeners();
  }

  Future<void> refreshMe() async {
    final me = await ApiService.instance.get('/auth/me');
    user = me['user'] as Map<String, dynamic>?;
    cards = (me['cards'] as List<dynamic>?) ?? [];
    consents = (me['consents'] as List<dynamic>?) ?? [];
    notifyListeners();
  }

  Future<void> setSession(String token, Map<String, dynamic> u) async {
    await ApiService.instance.setToken(token);
    user = u;
    await refreshMe();
  }

  Future<void> logout() async {
    try {
      await ApiService.instance.post('/auth/logout', {});
    } catch (_) {}
    await ApiService.instance.setToken(null);
    user = null;
    cards = [];
    consents = [];
    notifyListeners();
  }

  void toggleLang() {
    lang = lang == 'hi' ? 'en' : 'hi';
    notifyListeners();
  }

  String tr(String hi, String en) => lang == 'hi' ? hi : en;
}
