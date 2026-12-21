// מילון התרגום לאנגלית — נטען גם ב-index.html וגם ב-background.html.
// המפתחות הם מחרוזות המקור בעברית (כמצוין ב-API_REFERENCE § תוסף רב-לשוני);
// מחרוזת שאין לה מפתח כאן נשארת בעברית באופן טבעי.
// {n} / {q} / {v} / {msg} / {total} הם מצייני מקום שממולאים ב-t().
window.TRANSLATIONS = window.TRANSLATIONS || {};
window.TRANSLATIONS.en = {
  'לא ניתן להתחיל את הפעולה כרגע. נסו שוב': 'Cannot start the operation right now. Please try again.',
  // ── סרגל הכותרת והפילטרים ──
  'חנות תוספים': 'Plugin Store',
  'רענן רשימה': 'Refresh list',
  'חיפוש לפי שם, תיאור או תגית...': 'Search by name, description or tag…',
  'חיפוש תוספים': 'Search plugins',
  'כל הסטטוסים': 'All statuses',
  'יציב': 'Stable',
  'בטא': 'Beta',
  'ניסיוני': 'Experimental',
  'הסתרת תוספים שכבר מותקנים אצלך (למעט כאלה עם עדכון זמין)':
    'Hide plugins you already have installed (except those with an available update)',
  'הסתר מותקנים': 'Hide installed',
  'עדכן אותי בפתיחה': 'Notify me on startup',
  'הודעה בעליית אוצריא על עדכונים לתוספים ועל תוספים חדשים בחנות. כשמכובה — לא תוצג הודעה והתוסף לא ייטען בעלייה':
    'A notice when Otzaria starts about plugin updates and new plugins in the store. When off, no notice is shown and the plugin is not loaded at startup',
  'מיון': 'Sort',
  'מומלצים': 'Recommended',
  'החדשים ביותר': 'Newest',
  'עודכנו לאחרונה': 'Recently updated',

  // ── מצבים ומונים ──
  'טוען תוספים...': 'Loading plugins…',
  'לא נמצאו תוספים': 'No plugins found',
  'נסו לשנות את החיפוש או את הסינון.': 'Try changing the search or the filters.',
  'שגיאת רשת': 'Network error',
  'שגיאה בטעינת התוספים: {msg}': 'Failed to load plugins: {msg}',
  'אין חיבור לאינטרנט': 'No internet connection',
  'חנות התוספים צריכה אינטרנט כדי לעבוד. כשהמחשב יתחבר לאינטרנט — החנות תעבוד כרגיל.':
    'The Plugin Store needs the internet to work. Once this computer is connected, the store will work as usual.',
  'אם המחשב הזה לא אמור להיות מחובר לאינטרנט, אפשר להסיר את התוסף, או לעבור למצב "מנותק" בהגדרות התוכנה (בהגדרות של אוצריא עצמה, לא של התוסף).':
    'If this computer isn’t supposed to be connected to the internet, you can remove this plugin, or switch to “Offline” mode in the app’s settings (Otzaria’s own settings, not the plugin’s).',
  'נסו שוב': 'Try again',
  'השרת לא הגיב בזמן. נסו שוב בעוד רגע.': 'The server did not respond in time. Please try again in a moment.',
  'אין חיבור לאינטרנט — הקטגוריה תיטען כשהמחשב יתחבר': 'No internet connection — the category will load once this computer is connected',
  '{n} תוספים': '{n} plugins',
  '{n} מתוך {total}': '{n} of {total}',

  // ── ניווט ותצוגות ──
  'קטגוריות': 'Categories',
  'בית': 'Home',
  'כל התוספים': 'All plugins',
  'תוספים נבחרים': 'Featured',
  'לכל הקטגוריה ({n}) ←': 'See all ({n}) →',
  'לא מצאתם את מה שחיפשתם? ': 'Didn’t find what you were looking for? ',
  'עיינו בכל התוספים ({n}) ←': 'Browse all plugins ({n}) →',
  'קטגוריה': 'Category',
  'שגיאה בטעינת הקטגוריה — נסו לרענן': 'Failed to load the category — try refreshing',
  'נמצאו {n} תוצאות עבור „{q}"': 'Found {n} results for “{q}”',
  'לא נמצאו התאמות מדויקות — מוצגות תוצאות קרובות': 'No exact matches — showing close results',
  'כל התגיות': 'All tags',
  'הצג עוד': 'Show more',
  'הצג פחות': 'Show less',
  'לכל הקטגוריה ←': 'See all →',

  // ── לשוניות: תוספים מאומתים והרחבות ──
  'סוג התוספים': 'Plugin type',
  'תוספים': 'Plugins',
  'הרחבות': 'Extensions',
  'תוספים אלה פותחו על ידי מפתחים עצמאיים ללא קשר לאוצריא, אבל עברו בדיקה ואישור על ידי צוות אוצריא.': 'These plugins were developed by independent developers with no affiliation to Otzaria, but were reviewed and approved by the Otzaria team.',
  'הרחבות אלה אינן חלק מאוצריא: הן פותחו בידי מפתחים עצמאיים, והאחריות עליהן מוטלת על מפתחיהן. התקנת הרחבות רבות עלולה לפגוע בנוחות השימוש — התקינו רק את מה שאתם צריכים.':
    'These extensions are not part of Otzaria: they were developed by independent developers, who are responsible for them. Installing many extensions can make the app less comfortable to use — install only what you need.',
  'אומת ואושר על ידי אוצריא': 'Verified and approved by Otzaria',
  'תוכן תורני שנכתב בבינה מלאכותית ולא אומת': 'Torah content written by AI and not verified',
  'מקרא': 'Legend',
  'עדיין אין תוספים מאומתים': 'No verified plugins yet',
  'צוות אוצריא עדיין לא אישר תוספים לרשימה זו.': 'The Otzaria team has not approved any plugins for this list yet.',
  'אין הרחבות': 'No extensions',
  'מעבר ל„{tab}"': 'Go to “{tab}”',
  'אין תוצאות עבור „{q}" בלשונית זו': 'No results for “{q}” in this tab',
  'הצגת {n} תוצאות ב„{tab}" ←': 'Show {n} results in “{tab}” →',

  // ── כרטיס ותגיות ──
  'גרסה {v}': 'Version {v}',
  'כמות הורדות': 'Download count',
  // סוגריים סביב מספר — מדרגים בשורת המטא, תוספים בשבב קטגוריה
  '({n})': '({n})',
  'דירוג ממוצע מתוך {n} מדרגים': 'Average rating from {n} ratings',

  // ── דף פרטים ──
  'חזרה לחנות': 'Back to store',
  'דירוג': 'Rating',
  'תיאור': 'Description',
  'מידע כללי': 'General info',
  'גרסה': 'Version',
  'סטטוס': 'Status',
  'הורדות': 'Downloads',
  'גודל': 'Size',
  'מפתח': 'Developer',
  'עודכן': 'Updated',
  'תאימות': 'Compatibility',
  'חיבור אינטרנט': 'Internet connection',
  'נדרש': 'Required',
  'לא נדרש': 'Not required',
  'שים לב': 'Note',
  'מוצגת הגרסה התואמת לגרסת אוצריא שלך. קיימת גרסה חדשה יותר ({v}) הדורשת גרסת אוצריא מתקדמת יותר.':
    'Showing the version compatible with your Otzaria build. A newer version ({v}) exists but requires a newer Otzaria.',
  'תגיות': 'Tags',
  // ── דירוגים (תצוגה בלבד; הדירוג עצמו נעשה באתר) ──
  'דירוג המשתמשים': 'User ratings',
  '{n} מדרגים': '{n} ratings',
  '{n} דירוגים מאומתים': '{n} verified ratings',
  'מדרגים שהתקנת התוסף אצלם נרשמה בפועל': 'raters whose installation was actually recorded',
  'הדירוג נאסף בדף התוסף באתר החנות': 'Ratings are collected on the plugin page at the store website',
  'התוסף עדיין לא דורג': 'This plugin has no ratings yet',
  'צילומי מסך': 'Screenshots',
  'צילום מסך': 'Screenshot',

  // ── התקנה ועדכון ──
  'מותקן ✓': 'Installed ✓',
  'מותקן ✓ · פתיחה': 'Installed ✓ · Open',
  'פתיחת התוסף': 'Open the plugin',
  'לא ניתן לפתוח את התוסף': 'Could not open the plugin',
  'עדכון': 'Update',
  'התקנה': 'Install',
  'מתקין...': 'Installing…',
  'מעדכן...': 'Updating…',
  'הותקן בהצלחה!': 'Installed successfully!',
  'עודכן בהצלחה!': 'Updated successfully!',
  'הותקן בהצלחה! לחצו לפתיחה': 'Installed successfully! Click to open',
  'עודכן בהצלחה! לחצו לפתיחה': 'Updated successfully! Click to open',
  'ההתקנה נכשלה - לחץ שוב לנסיון נוסף': 'Installation failed — click again to retry',
  'העדכון נכשל - לחץ שוב לנסיון נוסף': 'Update failed — click again to retry',
  'שגיאה': 'Error',
  'נשלח ✓': 'Sent ✓',

  // ── חלונית העדכונים ──
  'עדכונים זמינים ({n})': 'Updates available ({n})',
  '{from} ← {to}': '{from} → {to}',
  'עדכן': 'Update',
  'עדכן הכל': 'Update all',
  'הושלם ✓': 'Done ✓',
  'נסה שוב את מה שנכשל': 'Retry the ones that failed',

  // ── הודעת תוסף חדש ──
  'תוסף חדש בחנות!': 'A new plugin is in the store!',
  '{n} תוספים חדשים בחנות!': '{n} new plugins are in the store!',
  'צפה': 'View',
  'סגור': 'Close',

  // ── הודעות מופע הרקע ──
  'יש עדכונים זמינים לתוספים שברשותך וגם תוספים חדשים בחנות. לחצו כאן לפתיחת חנות התוספים.':
    'Updates are available for your plugins, and there are new plugins in the store. Click here to open the Plugin Store.',
  'יש עדכונים זמינים לתוספים שברשותך. לחצו כאן לפתיחת חנות התוספים.':
    'Updates are available for your plugins. Click here to open the Plugin Store.',
  'יש תוסף חדש בחנות התוספים. לחצו כאן לפתיחה.':
    'A new plugin is available in the Plugin Store. Click here to open it.',
  'יש {n} תוספים חדשים בחנות התוספים. לחצו כאן לפתיחה.':
    '{n} new plugins are available in the Plugin Store. Click here to open it.',
};
