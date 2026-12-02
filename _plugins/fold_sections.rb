# 계산기 본문(#guide)을 h2 마다 접는 칸(<details class="fold">)으로 나눈다. _layouts/calculator.html 에서
#
#   {{ content | fold_sections }}
#
# 왜: 휴대폰에서 결과 아래의 해설·FAQ 가 스크롤을 1~2만 px 늘렸다(2026-12-02 사장님 요청: '기타 부가적인 내용은
# 아코디언 처리해서 스크롤 줄여줘'). 좁은 화면(920px 이하)은 제목 줄만 보이고 누르면 펼쳐진다. 넓은 화면은
# details 바로 뒤의 짧은 인라인 스크립트(_includes/fold-open.html)가 그리기 전에 열어 화면이 밀리지 않는다 —
# 입력칸의 details.more 와 같은 방식. 스크립트가 없으면 접힌 채로 두고 눌러서 연다.
#
# · 맨 위 단계의 <h2 …>…</h2> 에서만 자른다(속성·안쪽 마크업 그대로, 다른 요소 안에 든 h2 는 건드리지 않는다).
#   첫 h2 앞의 글은 접지 않는다. h2 는 id 그대로 <summary> 안에 둔다 — 본문·다른 쪽 링크(#faq, /severance/#ordinary)와
#   제목 차례가 그대로다. 접힌 칸 안의 자리로 가는 링크는 assets/js/fold.js 가 칸을 열고 그 자리로 옮긴다.
# · 광고(<aside class="ad …">)는 절대 details 안에 두지 않는다 — 숨은 칸의 광고는 AdSense 정책 위반이고 요청만 낭비한다.
#   광고가 들어 있던 칸 바로 뒤(칸과 칸 사이)로 옮긴다. 각 계산기 본문의 광고는 원래 다음 h2 바로 앞에 있어서 자리가 같다.
# · '자주 묻는 것' 칸은 제목 옆에 질문 수('질문 5개')를 붙인다 — 접힌 채로도 무엇이 들었는지 보이게.
#   제목과 표시 사이에 빈칸 하나를 둔다(화면에는 flex 간격만 보이고, 글만 읽는 도구는 '자주 묻는 것 질문 4개' 로 읽는다).
# 안내 페이지(/rates/ 등)의 본문은 그 페이지의 본문이라 접지 않는다(이 필터를 쓰지 않는다). docs/CALCULATORS.md 의 '접는 칸'.
module Jekyll
  module FoldSections
    VOID = %w[area base br col embed hr img input link meta param source track wbr].freeze
    RAW = %w[script style textarea].freeze
    TAG = %r{<!--.*?-->|<(/?)([a-zA-Z][a-zA-Z0-9-]*)\b(?:[^>"']|"[^"]*"|'[^']*')*?(/?)>}m

    # 맨 위 단계 덩어리로 나눈다 → [[:text, html] | [:el, html, 태그 이름, 여는 태그]]
    # 닫는 태그를 생략한 요소(<li> 등)는 바깥 요소가 닫힐 때 같이 닫힌 것으로 본다.
    def self.chunks(html)
      out = []
      stack = []
      el_start = nil
      opener = nil
      last = 0
      pos = 0
      while (m = TAG.match(html, pos))
        pos = m.end(0)
        next if m[0].start_with?("<!--")

        closing = m[1] == "/"
        name = m[2].downcase
        if closing
          i = stack.rindex(name)
          next unless i

          stack.slice!(i..)
          if stack.empty? && el_start
            out << [:el, html[el_start...pos], opener[:name], opener[:tag]]
            el_start = nil
            last = pos
          end
          next
        end
        if stack.empty?
          out << [:text, html[last...m.begin(0)]] if m.begin(0) > last
          el_start = m.begin(0)
          opener = { name: name, tag: m[0] }
        end
        if VOID.include?(name) || m[3] == "/"
          if stack.empty?
            out << [:el, html[el_start...pos], name, m[0]]
            el_start = nil
            last = pos
          end
          next
        end
        if RAW.include?(name)
          close = html.index(%r{</#{name}\s*>}i, pos)
          pos = close ? close + html[close..][%r{\A</#{name}\s*>}i].length : html.length
          if stack.empty?
            out << [:el, html[el_start...pos], name, m[0]]
            el_start = nil
            last = pos
          end
          next
        end
        stack << name
      end
      out << [:text, html[(el_start || last)..]] if (el_start || last) < html.length
      out
    end

    def self.ad?(chunk)
      chunk[0] == :el && chunk[2] == "aside" &&
        chunk[3][/\sclass\s*=\s*["']([^"']*)["']/i, 1].to_s.split.include?("ad")
    end

    def fold_sections(input)
      html = input.to_s
      parts = FoldSections.chunks(html)
      return html unless parts.any? { |c| c[0] == :el && c[2] == "h2" }

      site = @context.registers[:site]
      open_js = File.read(File.join(site.source, "_includes", "fold-open.html")).strip
      intro = []
      sections = []
      parts.each do |c|
        if c[0] == :el && c[2] == "h2"
          sections << { h2: c[1], body: [], ads: [] }
        elsif sections.empty?
          intro << c[1]
        elsif FoldSections.ad?(c)
          sections.last[:ads] << c[1]
        else
          sections.last[:body] << c
        end
      end

      out = intro.join
      sections.each do |s|
        hint = ""
        if s[:h2].gsub(/<[^>]*>/, "").include?("자주 묻는")
          n = s[:body].count { |c| c[0] == :el && c[2] == "h3" }
          hint = %( <span class="fold-hint">질문 #{n}개</span>) if n.positive?
        end
        body = s[:body].map { |c| c[1] }.join
        out << %(<details class="fold">\n<summary>#{s[:h2]}#{hint}</summary>\n<div class="fold-body">\n#{body.strip}\n</div>\n</details>\n#{open_js}\n)
        s[:ads].each { |a| out << "\n#{a}\n\n" }
        out << "\n"
      end
      out
    end
  end
end

Liquid::Template.register_filter(Jekyll::FoldSections)
