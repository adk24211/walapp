# 해가 바뀌면 달라지는 제목과 변경 이력을 _data 에서 채운다.
#
# front matter 에
#   from_data: { title: changes.title, h1: changes.h1, changelog: "+changes.log" }
# 라고 적으면, 렌더하기 전에
#   · page.title·page.h1 을 site.data.changes.title·h1 값으로 바꾸고
#   · 앞에 '+' 가 붙은 것(changelog)은 front matter 의 목록 뒤에 자료의 목록을 덧붙인다.
# 그래야 <title>·og:title·JSON-LD·h1 이 모두 같은 값을 쓰고(jekyll-seo-tag 는 page.title 을 읽는다),
# sitemap lastmod(_plugins/lastmod.rb, 이 파일 다음에 돈다)도 자료가 만든 변경 이력 날짜를 센다.
# front matter 의 title 은 자료가 없을 때를 위한 자리일 뿐이고, 자료가 비어 있으면 빌드를 멈춘다 —
# '2027년 1월부터…' 같은 제목이 조용히 예전 값으로 남지 않게. 덧붙이는 목록은 비어 있어도 된다.
#
# /changes/ 의 제목과 변경 이력은 scripts/calc/changes.mjs 가 날짜를 보고 만든다
# (1~6월 '…1월에 바뀐', 7~12월 '…1월부터 바뀌는', 넘어간 날과 값이 정해진 날의 이력).
Jekyll::Hooks.register :site, :pre_render do |site, _payload|
  site.pages.each do |p|
    map = p.data["from_data"]
    next unless map.is_a?(Hash)

    map.each do |key, path|
      append = path.to_s.start_with?("+")
      src = path.to_s.delete_prefix("+")
      v = site.data.dig(*src.split("."))
      if append
        raise "from_data: #{p.path} 의 #{key} 에 덧붙일 _data 목록(#{src})이 없어요. node scripts/calc/build_examples.mjs 를 먼저 돌리세요." unless v.is_a?(Array)

        p.data[key] = Array(p.data[key]) + v
      else
        raise "from_data: #{p.path} 의 #{key} 를 채울 _data 값(#{src})이 없어요. node scripts/calc/build_examples.mjs 를 먼저 돌리세요." if v.nil? || v.to_s.strip.empty?

        p.data[key] = v
      end
    end
  end
end
