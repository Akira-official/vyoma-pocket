/**
 * Vyoma Pocket — Report an issue view
 */
window.ReportView = {
  render: function (preselect) {
    var U = window.VyomaUtils;
    var apps = (window.VyomaState.get().apps || []);
    var options = apps.map(function (a) {
      var t = U.splitName(a.name).title;
      return '<option value="' + U.escapeHTML(t) + '"' + (preselect && preselect === t ? ' selected' : '') + '>' + U.escapeHTML(t) + '</option>';
    }).join('');

    return (
      '<div class="view view--report"><section class="section" style="padding-top:32px;"><div class="container narrow">' +
        '<div class="section-head section-head--center">' + window.VyomaArt.mascot('tablet', 'report-mascot') + '<span class="eyebrow">we read every note</span><h1 class="section-title">Report an <em>issue</em></h1>' +
        '<p class="section-sub">Found a bug or have an idea? Tell us what happened and we&rsquo;ll look into it.</p></div>' +
        '<div class="form-panel">' +
          '<div class="report-form__status" id="report-status" role="status"></div>' +
          '<form id="report-issue-form" novalidate>' +
            '<label class="form-field"><span class="form-field__label">Your name<span class="required-mark">*</span></span><input class="form-field__control" type="text" name="name" autocomplete="name" maxlength="80" required></label>' +
            '<label class="form-field"><span class="form-field__label">Email, so we can reply<span class="required-mark">*</span></span><input class="form-field__control" type="email" name="email" autocomplete="email" inputmode="email" maxlength="120" required></label>' +
            '<label class="form-field"><span class="form-field__label">Which app?</span><select class="form-field__control" name="app">' + options + '<option value="General"' + (!preselect ? ' selected' : '') + '>The website / something else</option></select></label>' +
            '<label class="form-field"><span class="form-field__label">Device and browser</span><input class="form-field__control" type="text" name="system" id="report-system" maxlength="120" placeholder="e.g. Android 14, Chrome"></label>' +
            '<label class="form-field"><span class="form-field__label">What happened?<span class="required-mark">*</span></span><textarea class="form-field__control" name="description" rows="5" minlength="5" maxlength="3000" placeholder="Steps to reproduce, what you expected, what you saw instead&hellip;" required></textarea></label>' +
            '<button type="submit" class="btn btn-primary btn-lg btn-block">Send report ' + U.icons.send() + '</button>' +
          '</form>' +
        '</div>' +
      '</div></section></div>'
    );
  }
};
